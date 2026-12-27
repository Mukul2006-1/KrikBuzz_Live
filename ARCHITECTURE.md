# Krikbuzz Live — System Architecture

This document gives evaluators a concise, technical overview of how **Krikbuzz Live** is designed, how data flows from ball generation to connected fans in under a second, and how correctness and resilience are guaranteed.

---

## 1. High-Level Architecture

```mermaid
flowchart TB
  subgraph Client["React 19 + Vite + Tailwind PWA"]
    UI["Scoreboard / Live Feed / Predictions / Chat / Ask AI / Scorecard"]
    Pages["ICC Events / IPL Schedule / Recent Scorecards"]
    WSC["Reconnecting WS Client (tracks lastSeq + cycle)"]
    Cache["Service Worker + localStorage Offline Scorecard"]
  end

  subgraph Edge["Single HTTP/WS Origin (Node 24 + Express 5 + ws)"]
    API["REST API (/api/*)"]
    WSHub["WebSocket Hub (/ws?matchId&since)"]
    Sim["Demo Ball Simulator (2.5s loop, SIMULATOR_ENABLED)"]
    Bus["In-Process Event Bus (EventEmitter)"]
    AI["AI Service (Gemini / Groq / OpenRouter + Grounded Fallback)"]
  end

  subgraph Data["Persistent Store"]
    PG[("PostgreSQL (pg pool, FOR UPDATE transactions)")]
  end

  UI <-->|HTTPS Bearer JWT| API
  WSC <-->|WSS /ws| WSHub
  UI --- Cache
  API --> PG
  API --> AI
  API --> Bus
  Sim --> PG
  Sim --> Bus
  Sim -.->|async, non-blocking| AI
  AI -.->|commentary / summary| PG
  AI -.->|publish update| Bus
  Bus --> WSHub
  WSHub --> PG
```

**Design principle**: Serving the REST API, WebSocket hub, and compiled React SPA from a single Node.js HTTP server eliminates CORS complexity in production and keeps deployment to one container (`Dockerfile`).

---

## 2. Core Components

| Module | Path | Responsibility |
|---|---|---|
| Entrypoint & Lifecycle | `server/src/index.ts` | Initializes PostgreSQL, Event Bus, Express app, WS Hub, and simulator; handles graceful `SIGINT`/`SIGTERM` shutdown. |
| Config & AI Status | `server/src/config.ts` | Parses env vars and exposes active AI provider (`gemini`, `groq`, `openrouter`, or `fallback`). |
| Database Layer | `server/src/db.ts` | Manages `pg.Pool` (auto-SSL for cloud Postgres, 20s cold-start timeout), idempotent schema creation, seed data (`demo` match + admin), and `withTransaction()`. |
| Auth & RBAC | `server/src/auth.ts` | `crypto.scryptSync` + `timingSafeEqual` password hashing, HMAC-SHA256 JWT sign/verify, `requireAuth` (re-reads role from DB), `requireRole('admin')`. |
| Cricket Engine | `server/src/cricket.ts` | Transactional ball ingestion (`FOR UPDATE`), legal-ball overs math, CRR/RRR, authentic two-batter strike rotation, prediction trigger, analytics/scorecard aggregation. |
| Predictions | `server/src/predictions.ts` | Validates buckets (`0-5`, `6-10`, `11+`), locks once over starts, enforces uniqueness per fan per over, scores `10` / `3` / `0`, computes leaderboard. |
| Event Bus | `server/src/bus.ts` | In-process `EventEmitter` pub/sub fanning out `ball`, `commentary`, `chat`, `leaderboard`, `innings_summary`, and `match_reset` events to the WebSocket hub. |
| WebSocket Hub | `server/src/wsHub.ts` | Per-match rooms, keepalive pings, guaranteed ordered catch-up replay (`seq > since`) with concurrent live-event buffering and deduplication. |
| Simulator | `server/src/simulator.ts` | Orchestrates delivery commit → instant WS fan-out → detached async AI commentary & innings summaries; loops cleanly forever with monotonic `seq`; guards in-flight tasks on shutdown. |
| AI Service | `server/src/ai.ts` | Provider cascade (Gemini → Groq → OpenRouter → deterministic grounded fallback) for commentary, chat moderation (`422`), grounded **Ask the Match**, and **G2** 3-highlight innings summaries. |
| Rate Limiter | `server/src/rateLimit.ts` | Sliding-window limiter enforcing **5 chat messages / 10s** per user per match (`HTTP 429`). |
| Live Client Hook | `client/src/hooks/useLiveMatch.ts` | Reconnecting WS client, strict `cycle` isolation, stale-cursor recovery after DB resets, throttled scorecard refresh, offline cache persistence, wicket notifications. |

---

## 3. PostgreSQL Data Model

All tables are created idempotently on startup (`initDb()`):

- **`users`**: `id`, `email` (UNIQUE), `password_hash` (`salt:scrypt`), `name`, `role` (`'fan' | 'admin'`), `created_at`
- **`matches`**: `id`, `title`, `team_a`, `team_b`, `overs_limit`, `status` (`'live' | 'completed'`), `cycle`, `current_innings`, `batting_team`, `bowling_team`, **`striker`**, **`non_striker`**, **`next_batter_idx`**, `target`, **`next_seq`**, `innings_summary_1` (JSONB), `innings_summary_2` (JSONB), `updated_at`
- **`balls`**: `id`, `match_id`, **`seq`** (`UNIQUE(match_id, seq)`), `cycle`, `innings`, `over_num`, `ball_in_over`, `is_legal`, `batter`, `bowler`, `runs_batter`, `extras`, `extra_type`, `total_runs`, `is_wicket`, `wicket_type`, `dismissed_batter`, `commentary`, `created_at`
- **`predictions`**: `id`, `match_id`, `user_id`, `cycle`, `innings`, `over_num`, `bucket` (`'0-5' | '6-10' | '11+'`), `actual_runs`, `points_awarded`, `created_at` — `UNIQUE(match_id, user_id, cycle, innings, over_num)`
- **`chat_messages`**: `id`, `match_id`, `user_id`, `user_name`, `text`, `created_at`

### Key Data Invariants
1. **Strict `seq` monotonicity**: `matches.next_seq` is incremented inside a `BEGIN ... SELECT ... FOR UPDATE ... COMMIT` transaction. Even when the demo match loops to a new `cycle`, `seq` never resets backwards — guaranteeing reconnect catch-up correctness forever.
2. **Cycle isolation**: `cycle` scopes scoreboards, strike state, predictions, and visible ball-by-ball commentary so previous-match deliveries never bleed into the current match.
3. **Legal-ball overs accuracy**: Wides and no-balls add runs (`total_runs`) without incrementing `legalBalls` or `ball_in_over`. Overs format is strictly `floor(legalBalls / 6) + "." + (legalBalls % 6)`.
4. **Authentic two-batter crease**: `striker`, `non_striker`, and `next_batter_idx` are persisted per match in PostgreSQL:
   - On wicket: dismissed batter is replaced by `roster.batters[next_batter_idx++]`.
   - On odd running runs (`1`, `3`, running byes/leg-byes, or extra runs off a wide): `striker` ↔ `non_striker` swap.
   - On end of over (6th legal ball): `striker` ↔ `non_striker` swap.

---

## 4. Critical Real-Time Flows

### A. Ball Ingestion, Sub-Second Fan-Out & Non-Blocking AI Commentary

AI latency **never blocks** live score delivery:

```mermaid
sequenceDiagram
  participant Sim as Simulator / Admin API
  participant PG as PostgreSQL (TX)
  participant Bus as Event Bus (EventEmitter)
  participant WS as WS Hub → All Fans
  participant AI as AI Service (Gemini / Fallback)

  Sim->>PG: BEGIN + SELECT matches FOR UPDATE
  Sim->>PG: INSERT ball (seq+1), rotate strike, score over predictions if 6th legal ball
  PG-->>Sim: COMMIT
  Sim->>Bus: publish({ type: "ball", seq, ball, scoreboard })
  Bus->>WS: fan-out immediately (< 1s)
  opt over completed & predictions scored
    Sim->>Bus: publish({ type: "leaderboard", leaderboard })
    Bus->>WS: update leaderboard live
  end
  par Detached async commentary (non-blocking)
    Sim--)AI: generateBallCommentary(ballDataOnly)
    AI--)PG: UPDATE balls SET commentary WHERE seq = ?
    AI--)Bus: publish({ type: "commentary", seq, commentary })
    Bus--)WS: attach commentary to rendered ball
  and If innings ended (G2)
    Sim--)AI: generateInningsSummary(matchId, innings)
    AI--)PG: UPDATE matches SET innings_summary_N
    AI--)Bus: publish({ type: "innings_summary", summary })
    Bus--)WS: display 3 highlights
  end
```

### B. Reconnect & Zero-Miss Catch-Up (`/ws?matchId=<id>&since=<seq>`)

```mermaid
sequenceDiagram
  participant C as Reconnecting Client
  participant Hub as WebSocket Hub
  participant PG as PostgreSQL

  C->>Hub: CONNECT /ws?matchId=demo&since=42
  Note over Hub: Mark client catchingUp=true and register in room immediately
  Hub->>C: { type: "snapshot", scoreboard }
  Hub->>PG: SELECT * FROM balls WHERE match_id=$1 AND seq > 42 ORDER BY seq ASC
  Note over Hub: Any live balls arriving now buffer in client.pendingBalls
  PG-->>Hub: [seq 43, 44, 45]
  Hub->>C: ball 43, ball 44, ball 45 (in order)
  Note over Hub: Flush client.pendingBalls where seq > lastSentSeq (deduplicated)
  Hub->>C: { type: "caught_up", lastSeq }
  Note over Hub: catchingUp=false → live stream resumes seamlessly
```

---

## 5. Feature Safeguards

- **Predictions (M4)**:
  - Open only for overs with **zero** deliveries recorded in the current `cycle` + `innings` (`409` if started, `409` if duplicate).
  - Scored transactionally inside `recordBall()` on the 6th legal ball: **10 pts** exact bucket match, **3 pts** adjacent bucket (`0-5` ↔ `6-10` ↔ `11+`), **0 pts** otherwise.
- **Fan Chat (M5)**:
  - Sliding-window rate limit: **5 messages / 10 seconds** per `(matchId, userId)` → `HTTP 429` with `Retry-After`.
  - Moderation runs a fast local abuse/threat/slur filter plus optional LLM moderation pass → blocked messages return `HTTP 422` and are never persisted or broadcast.
- **Ask the Match (M6)**:
  - Computes ground-truth statistics directly from PostgreSQL (`getMatchAnalytics()`).
  - Explicitly refuses out-of-scope questions (weather, player salaries, future outcomes, historical trivia) with `grounded: false`.
  - When an LLM key is configured, the system prompt strictly restricts answers to the injected JSON fact context so no numbers are invented.
- **Offline & Stale-Cursor Resilience (Bonus + M7)**:
  - Service Worker (`client/public/sw.js`) caches the app shell; `useLiveMatch` persists the latest scoreboard, cycle balls, and scorecard analytics in `localStorage`.
  - If a client's cached `lastSeq` is ever ahead of the server's `snapshot.lastSeq` (e.g. after a DB reset/reseed), the client resets its cursor and reloads current-cycle balls automatically.

---

## 6. Production Deployment (Render / Docker)

- Multi-stage [`Dockerfile`](Dockerfile): builds TypeScript server & Vite SPA in `node:22-alpine`, runs production-only dependencies on `node:24-alpine`.
- [`.dockerignore`](.dockerignore) anchors `/node_modules`, `/dist`, `/.git`, `/data` to the repository root so clean Linux binaries are installed and nested `client/src/data/` is preserved.
- Secrets live solely in platform environment variables (`.env` is gitignored and dockerignored).
- Health check endpoint: `GET /api/health` → `{ "status": "ok" }`.
- Diagnostics endpoint: `GET /api/status` → DB, simulator, and active AI provider info.

---

## 7. Security Summary

- Passwords hashed with per-user random salt via `crypto.scryptSync` and compared with `crypto.timingSafeEqual`.
- Bearer JWTs signed with HMAC-SHA256 (`JWT_SECRET`) and verified with `crypto.timingSafeEqual` + `exp` check.
- `requireAuth` re-fetches the user's role from PostgreSQL on every protected request; self-signup strictly forces `role = 'fan'`.
- All SQL queries are parameterized (`$1, $2, ...`) — zero string concatenation with user input.
- Graceful shutdown (`isShuttingDown` guard in `simulator.ts`) prevents in-flight async AI tasks from writing to a closed DB pool on `SIGINT`/`SIGTERM`.

---

## 8. Verification

Automated contract tests in [`server/test/contract.test.ts`](server/test/contract.test.ts) (`npm test`) validate **8/8** end-to-end scenarios against PostgreSQL:
1. `GET /api/health` and `GET /api/status`
2. **M1**: Signup role enforcement, login, admin-only `simulate` (`401`/`403`/`200`)
3. **M2 + Strike Rotation**: Legal-ball overs, wides, two batters at crease, odd-run swap, end-of-over swap, wicket replacement
4. **M3**: REST `?since=<seq>` and WebSocket ordered catch-up replay before live delivery
5. **M4**: Prediction lock on over start, uniqueness guard, `10`/`3`/`0` scoring, leaderboard
6. **M5**: Chat moderation (`422`) and `5 msg / 10s` rate limit (`429`)
7. **M6**: Grounded **Ask the Match** answers and out-of-scope refusals
8. **Cycle Isolation**: Resetting match cycle clears visible stats/balls while preserving monotonic `seq`
