# Krikbuzz Live

A mobile-first real-time cricket match centre powered by **PostgreSQL**, **Express + native WebSockets (`ws`)**, **React + Vite + Tailwind**, optional **Redis pub/sub** multi-instance scaling, and **Gemini AI** (with grounded fallback).

## 1. Local Setup (PostgreSQL + Gemini AI)

1. **Create your `.env` file** (protected by `.gitignore` — never commit it!):
   ```powershell
   Copy-Item .env.example .env
   ```
2. **Add your Gemini API key** to `.env`:
   - Get a free key at https://aistudio.google.com/apikey
   - Set `GEMINI_API_KEY=your_key_here`
   - Optional: `GEMINI_MODEL=gemini-2.0-flash`
3. **Start PostgreSQL (and optional Redis)**:
   - **Local Docker**:
     ```bash
     docker compose up -d postgres redis
     ```
   - **Or Hosted Free Tier** (Neon / Supabase): paste the connection string into `.env` as `DATABASE_URL=...`. SSL is enabled automatically for non-localhost URLs.
4. **Build & Run**:
   ```bash
   npm install
   npm run build
   npm start
   ```
   Open **http://localhost:3000**.

   Startup logs confirm:
   - `[db] PostgreSQL connected and schema ready`
   - `[ai] Active provider: gemini (gemini-2.0-flash)` (or `fallback` if no key set)
   - `[simulator] Starting always-live demo match loop`

- **Default seeded admin** (for `POST /api/matches/:id/simulate` & quick-bowl bar):
  - Email: `admin@krikbuzz.live` (override via `ADMIN_EMAIL`)
  - Password: `Admin@12345` (override via `ADMIN_PASSWORD`)

## 2. Automated Tests

With PostgreSQL running:
```bash
npm test
```

## 3. Scaling WebSockets with Redis (G1)

```bash
docker compose up --build
```
Starts `postgres` + `redis` + `app-1` (`:3001`, simulator enabled) + `app-2` (`:3002`, receives all live events via Redis pub/sub).

## 4. Deploying Online (Render / Railway / Fly.io)

1. Provision a managed **PostgreSQL** database (and optional **Redis** for multi-instance scaling).
2. Deploy the repo using the included `Dockerfile`.
3. Set environment variables:
   - `DATABASE_URL`
   - `JWT_SECRET` (strong random secret)
   - `GEMINI_API_KEY`
   - `ADMIN_EMAIL` / `ADMIN_PASSWORD`
   - `SIMULATOR_ENABLED=true` (on one instance only if scaling horizontally)
   - `REDIS_URL` (optional, for G1)

## 5. Required API Contract

| Endpoint | Auth | Description |
|---|---|---|
| `GET /api/health` | Public | `{ "status": "ok" }` |
| `GET /api/status` | Public | DB, Redis, simulator, and active AI provider info |
| `POST /api/auth/signup` | Public | `{email, password, name}` → `{ token, user }` (role forced to `fan`) |
| `POST /api/auth/login` | Public | `{email, password}` → `{ token, user }` |
| `GET /api/matches` | Public | Live matches and scoreboard snapshots (incl. `striker` & `nonStriker`) |
| `GET /api/matches/:id/balls?since=<seq>` | Public | `{ balls: [...] }` strictly after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | Public | Replays missed balls in order before live `{ type: "ball", seq, ... }` |
| `POST /api/matches/:id/predictions` | Bearer | `{innings, over, bucket}` (`0-5`, `6-10`, `11+`), locked when over starts |
| `GET /api/matches/:id/leaderboard` | Public | Live leaderboard (10 exact / 3 adjacent) |
| `POST /api/matches/:id/chat` | Bearer | `{text}` — 5 msg / 10s (`429`), AI moderation (`422`) |
| `POST /api/matches/:id/ask` | Public | `{question}` → `{ answer, grounded }` |
| `POST /api/matches/:id/simulate` | Admin | Injects a delivery (401/403 enforced) |
