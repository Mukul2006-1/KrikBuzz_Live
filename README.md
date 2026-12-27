# Krikbuzz Live

A mobile-first, real-time cricket match centre where fans follow live ball-by-ball updates over WebSockets, catch up seamlessly after disconnects without missing a delivery, make over-by-over run predictions for a live leaderboard, chat with rate limiting and AI moderation, read non-blocking AI commentary, and ask grounded questions via **Ask the Match**.

---

## Highlights & Features

- **Real-time match centre** (default `demo` match, 1 ball every 2.5s, looping forever with strictly monotonic `seq`)
- **Authentic cricket scoring**: Two batters at the crease (`striker*` and `nonStriker`) with proper strike rotation on odd runs, end of over, and wicket replacements; legal balls only count toward overs (`X.Y`), CRR, and RRR
- **Cycle-isolated commentary**: Switching match cycles clears old commentary immediately while keeping `seq` strictly monotonic for WebSocket reconnect catch-up
- **Predictions & live leaderboard**: Predict `0-5`, `6-10`, or `11+` before an over starts; locked once the first delivery of the over is bowled; scored `10` (exact) / `3` (adjacent) / `0`
- **Moderated fan chat**: Realtime per-match chat, `5 msg / 10s` sliding-window rate limit (`HTTP 429`), and AI abuse moderation (`HTTP 422`)
- **AI commentary, Q&A & innings summaries**: Gemini (or Groq / OpenRouter) with a strict deterministic grounded fallback when no API key is configured
- **Additional pages**: Upcoming **ICC Events & Matches**, upcoming **IPL Matches** (with team filters), and **Recent Matches Scorecards** (curated sample/archive data)
- **PWA & bonus features**: Offline scorecard cache (`localStorage` + Service Worker), browser wicket alert toggle, and Web Speech API voice input for **Ask the Match**

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, PWA (`sw.js`) |
| Backend | Node.js 24, Express 5, TypeScript, native WebSockets (`ws`) |
| Database | PostgreSQL (`pg` pool, transactional `FOR UPDATE` locking, auto-SSL for cloud DBs) |
| Pub/Sub (optional G1) | Redis (`redis` client; falls back to in-process `EventEmitter` if `REDIS_URL` is unset) |
| AI Provider | Gemini API (`gemini-2.0-flash`), Groq, or OpenRouter (with grounded deterministic fallback) |

---

## Local Setup (For Reviewers)

### Prerequisites
- **Node.js `>= 22`** (recommended: **Node `24`**, which supports `--env-file-if-exists=.env`)
- **PostgreSQL** — either **Docker Desktop** locally, or a free hosted database (**Neon** / **Supabase**)
- *(Optional)* A free **Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey)

### 1. Install Dependencies
From the repository root (`Krikbuzz/`):
```bash
npm install
```

### 2. Configure Environment (`.env`)
```bash
# Windows PowerShell
Copy-Item .env.example .env

# macOS / Linux / Git Bash
cp .env.example .env
```

Edit `.env` (already ignored by `.gitignore` — **never commit `.env`**):
```env
PORT=3000
NODE_ENV=development
JWT_SECRET=replace-with-a-long-random-string

# Option A: Local Docker PostgreSQL
DATABASE_URL=postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz

# Option B: Hosted PostgreSQL (Neon / Supabase — SSL auto-enabled)
# DATABASE_URL=postgresql://user:pass@ep-xxxx.aws.neon.tech/neondb?sslmode=require

ADMIN_EMAIL=admin@krikbuzz.live
ADMIN_PASSWORD=Admin@12345

SIMULATOR_ENABLED=true
SIMULATOR_INTERVAL_MS=2500

# Optional: Live Gemini AI (omit to use grounded deterministic fallback)
# GEMINI_API_KEY=AIza...
# GEMINI_MODEL=gemini-2.0-flash

# Optional: Redis pub/sub for multi-instance WebSocket scaling (G1)
# REDIS_URL=redis://localhost:6379
```

### 3. Start PostgreSQL
- **With Docker**:
  ```bash
  docker compose up -d postgres
  ```
  *(To also run Redis for G1: `docker compose up -d postgres redis`)*
- **With Neon / Supabase**: No local container needed — just paste your connection string into `DATABASE_URL`.

### 4. Build & Start
```bash
npm run build
npm start
```

Open **http://localhost:3000**.

On startup, confirm the terminal logs:
```text
[db] PostgreSQL connected and schema ready
[ai] Active provider: gemini (gemini-2.0-flash)   # or "fallback" if no key set
[simulator] Starting always-live demo match loop (interval 2500ms)
[krikbuzz] Server listening on http://localhost:3000
[krikbuzz] WebSocket endpoint ws://localhost:3000/ws?matchId=demo&since=0
```

> **Tip**: Run `npm start` from the **project root** (`Krikbuzz/`), not from `client/`. After pulling UI updates, hard-refresh the browser (`Ctrl+Shift+R`) if the Service Worker cached an older build.

### Development Mode (Hot Reload)
Run in two terminals from the project root:
```bash
npm run dev          # Backend API + WS server on :3000
npm run dev:client   # Vite dev server on :5173 (proxies /api and /ws to :3000)
```

### Default Seeded Admin Account
- **Email**: `admin@krikbuzz.live` (override via `ADMIN_EMAIL`)
- **Password**: `Admin@12345` (override via `ADMIN_PASSWORD`)

Signing in as admin unlocks the **Admin Controls (Manual Bowl)** card below Fan Chat and authorizes `POST /api/matches/:id/simulate`. Self-signup (`POST /api/auth/signup`) always enforces the `fan` role.

> **Important**: Set `SIMULATOR_ENABLED=true` in `.env` for automatic simulation, and for checking admin controls, set `SIMULATOR_ENABLED=false` (then restart the server).

---

## Automated Tests

With PostgreSQL running:
```bash
npm test
```

> **Note for reviewers**:
> - `server/test/contract.test.ts` clears LLM API keys in-process for fast, deterministic assertions (your `.env` is untouched).
> - It **truncates `chat_messages`, `predictions`, and `balls`** in the configured database during test setup — use a dedicated `TEST_DATABASE_URL` if you want to keep live data separate.

Tests cover **8/8** cases:
- `GET /api/health` & `GET /api/status`
- **M1**: Signup (forces `fan`), login, `simulate` auth/role enforcement (`401` / `403` / `200`)
- **M2 + Strike Rotation**: Legal balls only for overs, wides, two batters at crease, odd-run swap, end-of-over swap, wicket batter replacement
- **M3**: `GET /api/matches/:id/balls?since=<seq>` & WS `/ws?matchId=demo&since=<seq>` in-order catch-up before live deliveries
- **M4**: Predictions validation, lock on over start (`409`), duplicate guard (`409`), scoring (`10`/`3`/`0`), leaderboard
- **M5**: Chat AI moderation (`422`) and `5 msg / 10s` rate limit (`429`)
- **M6**: Grounded **Ask the Match** answers and refusal of out-of-scope questions
- **Cycle Isolation**: Resetting to a new cycle clears cycle-scoped scoreboard/analytics while keeping `seq` strictly monotonic

---

## Required API & WebSocket Contract

All authenticated endpoints use **`Authorization: Bearer <token>`**.

| Method & Endpoint | Auth | Request Body / Query | Response |
|---|---|---|---|
| `GET /api/health` | Public | — | `200 { "status": "ok" }` |
| `GET /api/status` | Public | — | `200 { status, db, aiProvider, aiModel, redisEnabled, simulatorEnabled }` |
| `POST /api/auth/signup` | Public | `{ email, password, name }` | `201 { "token": "...", "user": { id, email, name, role, createdAt } }` (`role` always `fan`) |
| `POST /api/auth/login` | Public | `{ email, password }` | `200 { "token": "...", "user": { id, email, name, role, createdAt } }` |
| `GET /api/auth/me` | Bearer | — | `200 { "user": {...} }` |
| `GET /api/matches` | Public | — | `200 { "matches": [ScoreboardSnapshot] }` |
| `GET /api/matches/:id` | Public | — | `200 { "match": ScoreboardSnapshot }` |
| `GET /api/matches/:id/analytics` | Public | — | `200` full innings 1/2 batting & bowling scorecard, top scorers, top bowlers |
| `GET /api/matches/:id/balls` | Public | `?since=<seq>` (non-negative int, default `0`) | `200 { "balls": [...] }` every ball with `seq > since`, ordered ascending |
| `WS /ws` | Public | `?matchId=<id>&since=<seq>` | Streams `snapshot`, replays missed `{ "type": "ball", "seq": <int>, "ball": {...} }` in ascending order, buffers concurrent live balls, sends `caught_up`, then live `ball` / `commentary` / `chat` / `leaderboard` / `innings_summary` / `match_reset` |
| `POST /api/matches/:id/predictions` | Bearer | `{ innings, over, bucket }` where `bucket` ∈ `["0-5", "6-10", "11+"]` | `201 { "prediction": {...} }` · `409` if over started or duplicate · `400` invalid input |
| `GET /api/matches/:id/predictions/me` | Bearer | — | `200 { "predictions": [...] }` |
| `GET /api/matches/:id/leaderboard` | Public | — | `200 { "leaderboard": [{ rank, userId, name, points, exactHits, adjacentHits, predictions }] }` |
| `GET /api/matches/:id/chat` | Public | — | `200 { "messages": [...] }` (latest 60) |
| `POST /api/matches/:id/chat` | Bearer | `{ text }` | `201 { "message": {...}, "remainingInWindow": <int> }` · `429` rate limit (5/10s) · `422` moderation block |
| `POST /api/matches/:id/ask` | Public | `{ question }` | `200 { "answer": "...", "grounded": true\|false }` |
| `POST /api/matches/:id/simulate` | Bearer (`admin`) | Optional `{ runsBatter, extraType, extras, isWicket, wicketType, batter, bowler }` | `200 { ball, scoreboard, overCompleted, inningsEnded, matchCompleted }` · `401` unauth · `403` non-admin |

---

## Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | `postgres://krikbuzz:krikbuzz@localhost:5432/krikbuzz` | PostgreSQL connection string |
| `PGSSLMODE` | No | Auto | `require` or `disable` (auto-enabled for remote hosts) |
| `PORT` | No | `3000` | HTTP + WebSocket port |
| `JWT_SECRET` | Prod | dev default | Secret for signing Bearer JWTs |
| `ADMIN_EMAIL` | No | `admin@krikbuzz.live` | Seeded admin email |
| `ADMIN_PASSWORD` | No | `Admin@12345` | Seeded admin password |
| `SIMULATOR_ENABLED` | No | `true` | Enables looping `demo` match simulator |
| `SIMULATOR_INTERVAL_MS` | No | `2500` | Milliseconds between simulated deliveries (`<= 3000` recommended) |
| `REDIS_URL` | No | unset | Enables Redis pub/sub for multi-instance WS scaling (G1) |
| `GEMINI_API_KEY` | No | unset | Enables Gemini AI for commentary, moderation, Q&A, and summaries |
| `GEMINI_MODEL` | No | `gemini-2.0-flash` | Gemini model ID |
| `GROQ_API_KEY` | No | unset | Alternative LLM provider |
| `OPENROUTER_API_KEY` | No | unset | Alternative LLM provider |

---

## Scaling Across 2 Instances with Redis (G1)

```bash
docker compose up --build
```
Starts:
- **`postgres`** (`:5432`) — shared PostgreSQL database
- **`redis`** (`:6379`) — pub/sub fan-out bus
- **`app-1`** (`:3001`) — `SIMULATOR_ENABLED=true`
- **`app-2`** (`:3002`) — `SIMULATOR_ENABLED=false` (receives all live events via Redis pub/sub)

## Online Deployment (Render / Railway / Fly.io)
1. Provision a managed **PostgreSQL** database (and optional **Redis** instance for horizontal scaling).
2. Deploy using the included multi-stage [`Dockerfile`](Dockerfile).
3. Configure `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `SIMULATOR_ENABLED=true` (on one instance only if running multiple replicas).
