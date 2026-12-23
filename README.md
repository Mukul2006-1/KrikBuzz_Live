# Krikbuzz Live

A mobile-first real-time cricket match centre with sub-second WebSocket fan-out, seamless reconnect catch-up, over-by-over predictions & live leaderboard, rate-limited AI-moderated fan chat, non-blocking AI commentary, and grounded **Ask the match** Q&A.

## Quick Start

```bash
npm install
npm run build
npm start
```

Open **http://localhost:3000**.

- **API Health**: `GET http://localhost:3000/api/health` → `{ "status": "ok" }`
- **WebSocket**: `ws://localhost:3000/ws?matchId=demo&since=0`
- **Always-live demo match**: id `demo` (1 ball every 2.5s, loops forever with strictly increasing `seq`)
- **Default seeded admin** (for `POST /api/matches/:id/simulate`):
  - Email: `admin@krikbuzz.live` (override via `ADMIN_EMAIL`)
  - Password: `Admin@12345` (override via `ADMIN_PASSWORD`)

## Automated Tests

```bash
npm test
```

## Optional LLM Providers

Set any one of these environment variables (see `.env.example`). When unset, Krikbuzz Live uses a strictly grounded deterministic fallback for commentary, moderation, Q&A, and innings summaries:

- `GEMINI_API_KEY` (optional `GEMINI_MODEL`)
- `GROQ_API_KEY` (optional `GROQ_MODEL`)
- `OPENROUTER_API_KEY` (optional `OPENROUTER_MODEL`)

## Scaling WebSockets with Redis (G1)

```bash
docker compose up --build
```

Spins up `redis` + `app-1` (`:3001`, simulator enabled) + `app-2` (`:3002`, receives all live events via Redis pub/sub).

## Required API Contract

| Endpoint | Auth | Description |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | `{email, password, name}` → `{ token, user }` (role forced to `fan`) |
| `POST /api/auth/login` | Public | `{email, password}` → `{ token, user }` |
| `GET /api/matches` | Public | Live matches and scoreboard snapshots |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Replays missed balls in order before live `{ type: "ball", seq, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{innings, over, bucket}` (`0-5`, `6-10`, `11+`), locked when over starts |
| `GET /api/matches/:id/leaderboard` | Public | Live leaderboard (10 exact / 3 adjacent) |
| `POST /api/matches/:id/chat` | Bearer | `{text}` — 5 msg / 10s (`429`), AI moderation (`422`) |
| `POST /api/matches/:id/ask` | Public | `{question}` → `{ answer, grounded }` |
| `POST /api/matches/:id/simulate` | Admin | Injects a delivery (401/403 enforced) |

