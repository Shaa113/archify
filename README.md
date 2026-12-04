# Archify

**System Design Studio, Architecture Analyzer & Capacity Simulator**

Archify is a full-stack, microservices-based system design platform for modeling distributed architectures, running deterministic graph validation and rules-based analysis (with automated topology fixes), simulating workload capacity, and generating AI-assisted system blueprints.

> **Reference Monolith:** The `backend/` directory contains the original single-process monolith (port `3000`) preserved strictly for reference. The active platform is the microservices architecture under `services/` paired with the React frontend in `frontend-app/`.

---

## Architecture Overview

```text
Browser (http://localhost:5173 in dev / Vercel in production)
  │
  │  Dev: Vite proxy (/api, /health, /ready)
  │  Prod: Vercel rewrite (/api/:path* -> Render api-gateway)
  ▼
api-gateway (:8080) ──────────────────────────▶ Redis (:6379 / Render Key Value)
  │  CORS, Helmet, trust proxy, rate limits,       ├── rl:auth:{ip}
  │  JWT + jti & invalidBefore revocation gate     ├── rl:ai:{userId}
  │                                                ├── rl:sim:{userId}
  │                                                ├── revoked:{jti}
  │                                                └── invalidBefore:{userId}
  │
  ├── /api/auth/*          ──▶ identity-service (:4001)     ──▶ MongoDB (identity_db)
  ├── /api/simulations/*   ──▶ simulation-service (:4003)   ──▶ MongoDB (simulation_db)
  └── /api/architectures/* ──▶ architecture-service (:4002) ──▶ MongoDB (architecture_db)
      /api/analysis/*                                       └──▶ Redis (dashboard cache)
      /api/ai/*
      /api/dashboard/*
      /api/meta/*
```

### End-to-End Request Trace (`GET /api/dashboard/summary`)
1. **Edge**: The browser sends `GET /api/dashboard/summary` with the `archify_session` HttpOnly cookie to Vite (`:5173`) or Vercel, which proxies `/api/*` to `api-gateway` (`:8080`).
2. **Gateway Security**: `api-gateway` attaches/preserves `X-Request-Id`, strips any client-supplied `x-user-id`, verifies the JWT signature and `jti` claim, checks `revoked:{jti}` and `invalidBefore:{userId}` in Redis, and forwards the request with `x-internal-key`, `x-user-id`, and `x-request-id`.
3. **Service & Cache**: `architecture-service` (`:4002`) verifies `x-internal-key` in constant time (`crypto.timingSafeEqual`) and checks `architecture-service:dashboard:{userId}` in Redis:
   - **Cache HIT**: Returns cached JSON immediately with `X-Cache: HIT`.
   - **Cache MISS**: Queries `architecture_db`, calls `simulation-service` (`GET /internal/simulations/summary`), caches non-degraded responses for `30s`, and returns JSON with `X-Cache: MISS`.

---

## Prerequisites

- **Node.js 22+** and **npm**
- **Docker Desktop** (with Docker Compose v2)
- **Windows PowerShell** (or POSIX shell)

---

## Local Setup & Running

### 1. Create the root `.env`
```powershell
cd d:\archify
Copy-Item .env.example .env
```

Generate alphanumeric secrets (important: `REDIS_PASSWORD` is embedded directly inside `REDIS_URL`, so special characters like `@`, `/`, `:`, or `#` will break URL parsing):
```powershell
node -e "const c=require('crypto'), s=()=>c.randomBytes(24).toString('hex'); console.log('JWT_SECRET='+s()); console.log('INTERNAL_API_KEY='+s()); console.log('REDIS_PASSWORD='+s())"
```
Paste those values (and optionally `GEMINI_API_KEY` for AI blueprints) into `d:\archify\.env`.

### 2. Start Backend Microservices (Docker Compose)
```powershell
cd d:\archify
docker compose up --build -d
docker compose ps
```
All 6 containers (`archify-mongo`, `archify-redis`, `archify-identity-service`, `archify-architecture-service`, `archify-simulation-service`, `archify-api-gateway`) should report `Up (healthy)`.

### 3. Start Frontend (`frontend-app`)
```powershell
cd d:\archify\frontend-app
npm ci
npm run dev
```
Open `http://localhost:5173/`. Vite proxies `/api`, `/health`, and `/ready` to `http://localhost:8080`.

---

## Testing & Verification

```powershell
# Service test suites (services with DB integration tests require MongoDB on 127.0.0.1:27017)
$env:NODE_ENV='test'
cd d:\archify\services\api-gateway; npm test
cd d:\archify\services\identity-service; npm test
cd d:\archify\services\architecture-service; npm test
cd d:\archify\services\simulation-service; npm test

# Frontend TypeScript check & production build
cd d:\archify\frontend-app; npx tsc --noEmit; npm run build

# End-to-end API smoke suite against the API Gateway
cd d:\archify
$env:BASE_URL='http://localhost:8080'
node scripts/api-smoke.mjs
```

> **Note:** Auth rate limits (`10` attempts / `15` min) are persisted in Redis and survive container restarts. See **Troubleshooting** if repeated smoke test runs trigger `429 AUTH_RATE_LIMITED`.

---

## Microservices Reference

| Service | Port | Responsibility | Data / Redis Keys Owned | Key Environment Variables |
| :--- | :--- | :--- | :--- | :--- |
| `api-gateway` | `8080` | CORS, `helmet`, `trust proxy`, rate limits, JWT + revocation gate, `X-Request-Id`, `/health`, `/ready` | `rl:auth:*`, `rl:ai:*`, `rl:sim:*`, `revoked:{jti}`, `invalidBefore:{userId}` | `JWT_SECRET`, `INTERNAL_API_KEY`, `REDIS_URL`, `FRONTEND_URL`, `TRUST_PROXY_HOPS` (`2`), `GATEWAY_AI_TIMEOUT_MS` (`35000`) |
| `identity-service` | `4001` | Register, login, logout, session, profile, password, preferences, account deletion | MongoDB `identity_db` | `DATABASE_URL`, `JWT_SECRET`, `INTERNAL_API_KEY`, `COOKIE_SECURE`, `ARCHITECTURE_SERVICE_URL` |
| `architecture-service` | `4002` | Architectures, validation, analyzer + preview/apply fixes, AI blueprints, dashboard summary, route catalog | MongoDB `architecture_db`, `architecture-service:dashboard:{userId}` | `DATABASE_URL`, `INTERNAL_API_KEY`, `REDIS_URL`, `GEMINI_API_KEY`, `AI_TIMEOUT_MS` (`30000`), `SIMULATION_SERVICE_URL` |
| `simulation-service` | `4003` | Deterministic capacity engine & `SimulationRun` history | MongoDB `simulation_db` | `DATABASE_URL`, `INTERNAL_API_KEY`, `ARCHITECTURE_SERVICE_URL` |

---

## Redis Architecture & Fail-Open Policy

| Key Pattern | Owner | TTL | Purpose |
| :--- | :--- | :--- | :--- |
| `rl:auth:<ip>` | `api-gateway` | `15m` (`900s`) | Auth rate limit counter (`10` / `15m`) |
| `rl:ai:<userId>` | `api-gateway` | `15m` (`900s`) | AI blueprint rate limit counter (`10` / `15m`) |
| `rl:sim:<userId>` | `api-gateway` | `15m` (`900s`) | Simulation rate limit counter (`30` / `15m`) |
| `revoked:<jti>` | `api-gateway` | Remaining JWT lifetime (`≤ 7d`) | Single-session revocation on logout |
| `invalidBefore:<userId>` | `api-gateway` | `7d` (`604800s`) | Bulk session invalidation on password change & account delete |
| `architecture-service:dashboard:<userId>` | `architecture-service` | `30s` | Cache-aside for `GET /api/dashboard/summary` (`X-Cache: HIT\|MISS`) |

### Fail-Open Behavior
When Redis is unreachable, `api-gateway` and `architecture-service` log the outage **once** (and log once upon recovery) and fail open:
- **Rate limiting**: Requests proceed without throttling (prioritizes availability over temporary brute-force protection).
- **Session revocation**: Valid-signature JWTs are accepted until Redis recovers.
- **Dashboard cache**: `architecture-service` computes the summary live from MongoDB and `simulation-service`.

---

## Failure Modes

- **`simulation-service` down**: `POST /api/simulations` returns `503`; `GET /api/dashboard/summary` returns `200` with `simulation: null, degraded: true` (never cached); `POST /api/architectures/:id/analyze` still runs structural rules (`NO_SIMULATION_YET`).
- **`identity-service` down**: Auth routes return `503` from `api-gateway`.
- **`architecture-service` down**: Architecture, analyzer, AI, and dashboard routes return `503`; `DELETE /api/auth/account` returns `502`/`504` and preserves the `User` record so the user can retry safely.
- **`redis` down**: `/ready` returns `200` with `degraded: true`; rate limits, revocation checks, and dashboard caching fail open.

---

## Deploy (Vercel + Render + MongoDB Atlas)

Target production topology: **Vercel** (`frontend-app`), **Render** (Free plan, Singapore region, Docker Web Services for `services/*` + **Render Key Value** for Redis), and **MongoDB Atlas** (`identity_db`, `architecture_db`, `simulation_db`).

### 1. MongoDB Atlas
Create a free M0 cluster, add a database user, allow network access (`0.0.0.0/0` for Render dynamic IPs), and copy three connection strings for `identity_db`, `architecture_db`, and `simulation_db`.

### 2. Render Key Value
Create a Free Key Value instance in **Singapore** and copy its internal `redis://...` connection string.

### 3. Render Docker Web Services (Singapore, Language: Docker)
Create services in this order (set Root Directory to `services/<service-name>`):

1. **`simulation-service`**
   - `NODE_ENV=production`
   - `DATABASE_URL=<atlas-simulation_db-uri>`
   - `INTERNAL_API_KEY=<shared-alphanumeric-secret>`
   - `ARCHITECTURE_SERVICE_URL=https://<architecture-service>.onrender.com` *(add once `architecture-service` is created)*
2. **`architecture-service`**
   - `NODE_ENV=production`
   - `DATABASE_URL=<atlas-architecture_db-uri>`
   - `INTERNAL_API_KEY=<shared-alphanumeric-secret>`
   - `REDIS_URL=<render-key-value-internal-url>`
   - `GEMINI_API_KEY=<your-gemini-key>` *(optional)*
   - `GEMINI_MODEL=gemini-3.5-flash-lite`
   - `AI_TIMEOUT_MS=30000`
   - `SIMULATION_SERVICE_URL=https://<simulation-service>.onrender.com`
3. **`identity-service`**
   - `NODE_ENV=production`
   - `DATABASE_URL=<atlas-identity_db-uri>`
   - `JWT_SECRET=<shared-alphanumeric-secret>`
   - `INTERNAL_API_KEY=<shared-alphanumeric-secret>`
   - `COOKIE_SECURE=true`
   - `ARCHITECTURE_SERVICE_URL=https://<architecture-service>.onrender.com`
4. **`api-gateway`**
   - `NODE_ENV=production`
   - `JWT_SECRET=<shared-alphanumeric-secret>`
   - `INTERNAL_API_KEY=<shared-alphanumeric-secret>`
   - `REDIS_URL=<render-key-value-internal-url>`
   - `FRONTEND_URL=https://<your-app>.vercel.app`
   - `IDENTITY_SERVICE_URL=https://<identity-service>.onrender.com`
   - `ARCHITECTURE_SERVICE_URL=https://<architecture-service>.onrender.com`
   - `SIMULATION_SERVICE_URL=https://<simulation-service>.onrender.com`
   - `TRUST_PROXY_HOPS=4` *(4 hops: Client -> Vercel -> Cloudflare -> Render)*
   - `GATEWAY_AI_TIMEOUT_MS=35000`

### 4. Vercel (`frontend-app`)
1. Replace `<GATEWAY-URL>` in `frontend-app/vercel.json` with your `api-gateway` Render hostname (`https://<gateway>.onrender.com`).
2. In Vercel Project Settings:
   - **Root Directory**: `frontend-app`
   - **Framework Preset**: `Vite`
   - **Install Command**: `npm ci` (no frontend env vars required)
3. Update `FRONTEND_URL` on Render `api-gateway` to match your Vercel production domain.

---

## Troubleshooting

- **Reset Redis rate-limit counters (`429 AUTH_RATE_LIMITED`)**:
  ```powershell
  docker exec archify-redis sh -c 'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli --scan --pattern "rl:*" | xargs -r env REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli DEL'
  ```
- **Stop containers vs. wipe all data**:
  ```powershell
  # Stop containers (preserves MongoDB and Redis volumes)
  docker compose down

  # WARNING: Deletes all named volumes and wipes MongoDB & Redis data permanently!
  docker compose down -v
  ```

---

## Known Limitations & Deliberate Non-Goals

- **Single Redis instance** (no Sentinel/Cluster HA).
- **Shared `INTERNAL_API_KEY`** across services (verified in constant time via `crypto.timingSafeEqual`).
- **No saga/outbox** for cascade deletes (mitigated by deleting downstream data before deleting the `User` record).
- **No Kafka, RabbitMQ, or BullMQ** — all requests are synchronous HTTP/REST, and simulation updates reflect in the dashboard after the `30s` cache TTL.
