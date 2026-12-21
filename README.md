# PlacementOS-MERN

Commercial-grade, multi-tenant SaaS Placement Management System built with MongoDB, Express, React, Node.js, and strict TypeScript.

## Architecture & Workspace Structure
- `shared/` (`@placementos/shared`) — Shared TypeScript enums, RBAC roles, and Zod validation schemas
- `backend/` (`@placementos/backend`) — Express.js + Mongoose REST API, 12-point Eligibility Engine, Brevo OTP/notifications, CSV reports, and Vitest + Supertest suite
- `frontend/` (`@placementos/frontend`) — React 19 + Vite + Tailwind CSS v4 (**Aurora Glass** Dark/Light UI) + Recharts + TanStack Query
- `tests/` — Playwright end-to-end browser tests
- `docs/` — [LEGACY_FEATURE_MAP.md](docs/LEGACY_FEATURE_MAP.md), [SECURITY_CHECKLIST.md](docs/SECURITY_CHECKLIST.md), and [DEPLOYMENT.md](docs/DEPLOYMENT.md)

## Quick Start (Local Development)
1. Copy `.env.example` to `.env` and set `MONGODB_URI` (local MongoDB or Atlas).
2. Install dependencies and build `@placementos/shared`:
   ```bash
   npm install
   npm run build --workspace=shared
   ```
3. Seed demo data (Local Development only — never run in production):
   ```bash
   npm run seed
   ```
4. Start backend & frontend:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

### Demo Credentials (After `npm run seed`)
All seeded accounts use password `Password123!`:
- `SUPER_ADMIN`: `super@placementos.app`
- `COLLEGE_ADMIN` (Alpha): `admin@alpha.edu`
- `PLACEMENT_OFFICER` (Alpha): `officer@alpha.edu`
- `DEPARTMENT_STAFF` (Alpha): `staff@alpha.edu`
- `RECRUITER` (Alpha): `recruiter@alpha.edu`
- `STUDENT` (Eligible, CGPA 8.9): `meera@alpha.edu`
- `STUDENT` (Ineligible, CGPA 5.9, 2 backlogs): `rohan@alpha.edu`
- `COLLEGE_ADMIN` (Beta tenant): `admin@beta.edu`

## Verification Scripts
- `npm run typecheck` — Strict TypeScript check across `shared`, `backend`, `frontend`
- `npm run lint` — ESLint across all TypeScript sources
- `npm run build` — Production build for all workspaces
- `npm run test` — Vitest + Supertest backend unit & integration suite
- `npm run test:e2e` — Playwright end-to-end browser suite
