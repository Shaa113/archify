# Archify Progress Tracker

## Stage 0 — MongoDB in Docker & Backend Startup (Done)
- Added `docker-compose.yml` (`mongo:7`, `archify-mongo`, port `27017:27017`, `mongo_data` volume, `mongosh` ping healthcheck).
- Added `backend/.env.example` with `DATABASE_URL=mongodb://127.0.0.1:27017/archify`.
- Added retry logic & diagnostic error help to `backend/src/config/db.js`.

## Stage 1 — Backend Auth, Tests & Validation (Done)
- Backend `npm test` (`node --test`) and `env.example` files in place.

## Stage 2 — Cookie-Session Auth in Frontend (Done)
- `frontend-app/src/services/apiClient.ts`: uses `credentials: "include"` (no Bearer header), triggers `setUnauthorizedHandler` on `401` for non-credential endpoints without redirect loops.
- `frontend-app/src/store/authStore.ts`: removed `authToken` dependency and legacy `"archify_auth_token"` key; `AuthResponse` expects `{ user }` only; `initialize()` calls `GET /api/auth/session` at module load (keeps hinted state if backend is unreachable, clears saved user if unauthenticated); `logout()` calls `POST /api/auth/logout` before clearing local state.
- Removed unused `frontend-app/src/services/authToken.ts`.
- Verified:
  - `npx tsc --noEmit` exited with code `0`.
  - Through Vite proxy (`http://localhost:5173/api/auth/*`): `POST /register` (`201`) sets `archify_session` `HttpOnly; SameSite=Lax`; `GET /session` returns `authenticated: true`; `POST /logout` clears `archify_session`; `GET /api/auth/me` after logout returns `401`.
  - Note: Chrome UI click-through was blocked because Chrome DevTools remote debugging was not active; verified via PowerShell `WebRequestSession` against `http://localhost:5173`.
