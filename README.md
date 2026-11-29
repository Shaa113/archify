# Archify

AI-assisted system design learning, validation, analysis, and deterministic capacity simulation platform.

## Tech Stack
- **Frontend (`frontend-app/`)**: React 19, TypeScript, Vite, Tailwind CSS, React Flow (`@xyflow/react`)
- **Backend (`backend/`)**: Node.js 22 (ESM), Express 5, Mongoose 9, Zod, Helmet, `express-rate-limit`, `@google/genai`
- **Database**: MongoDB 7 (`docker-compose.yml`)

## Local Setup (Windows PowerShell)

1. **Start MongoDB in Docker** (from repo root):
   ```powershell
   docker compose up -d
   docker compose ps
   ```
2. **Configure backend environment**:
   ```powershell
   Copy-Item backend\.env.example backend\.env
   # Edit backend\.env and set GEMINI_API_KEY and a 16+ char JWT_SECRET
   ```
3. **Run backend**:
   ```powershell
   cd backend
   npm install
   npm run dev
   ```
4. **Run frontend**:
   ```powershell
   cd frontend-app
   npm install
   npm run dev
   ```
   Open http://localhost:5173/ (Vite proxies `/api` and `/health` to `http://localhost:3000`).

## Verification Commands
```powershell
# Backend tests (requires archify-mongo running on 127.0.0.1:27017)
cd d:\archify\backend; $env:NODE_ENV='test'; npm test

# Frontend typecheck & production build
cd d:\archify\frontend-app; npx tsc --noEmit; npm run build
```

## Manual E2E Checklist
1. Register a new account, reload the page (session persists via `archify_session` cookie), log out, and log back in.
2. Open **Architecture Studio**, drag Client -> API Gateway -> App Server -> Redis -> SQL Database, connect them, and click **Save**.
3. Open **Validation**, select the saved architecture, run validation, and click a finding to highlight the node in Studio.
4. Open **Simulations**, run a simulation, change an input, run again, and compare the two runs.
5. Open **Analyzer**, run analysis, inspect a finding, mark it Reviewed, and reload to verify persistence.
6. Open **Dashboard**, generate an AI blueprint (requires `GEMINI_API_KEY`), and confirm counts/activity update.
7. Open **Settings**, toggle Dark/Light theme, update profile & preferences, reload to verify persistence, change password, and test **Delete account** (removes all user data).

## Documentation
- [Architecture Overview](docs/architecture.md)
- [API Reference](docs/api.md)
- [Module Boundaries](docs/module-boundaries.md)
- [Decisions](docs/decisions.md)
