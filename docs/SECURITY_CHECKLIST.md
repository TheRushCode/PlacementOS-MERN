# Security Hardening & Audit Checklist

## 1. Cross-Origin Cookie & Proxy Configuration (Vercel ↔ Render)
- `app.set("trust proxy", 1)` is enabled in `backend/src/app.ts` so `express-rate-limit` and secure cookie flags honor `X-Forwarded-Proto` behind Render's reverse proxy.
- Refresh token cookies (`placementos_refresh_token`) are configured in `backend/src/services/jwt.service.ts` with:
  - `httpOnly: true` (prevents XSS JavaScript access)
  - `secure: env.NODE_ENV === "production"`
  - `sameSite: env.NODE_ENV === "production" ? "none" : "lax"` (supports Vercel → Render cross-origin requests in production)
  - `path: "/api/v1/auth"`

## 2. CORS & Security Headers
- Strict origin allowlist via `CORS_ORIGIN` (comma-separated origins) with `credentials: true`.
- `helmet()` enabled on Express API.
- `frontend/vercel.json` enforces `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin`.

## 3. Authentication, Rate Limiting & Input Validation
- Short-lived JWT Access Token (`15m`) + SHA-256 hashed Refresh Token rotation + logout/reset revocation.
- Passwords hashed with `bcryptjs` (cost factor 10); 6-digit OTPs hashed with `bcryptjs` and TTL-indexed with max 5 attempts.
- Dedicated rate limiter on `/api/v1/auth/*` (40 requests / 15 min in production) plus global API rate limiter (300 requests / 15 min).
- Strict Zod validation (`@placementos/shared`) on all request bodies and report query parameters.
- Request body sanitizer strips keys starting with `$`, `__proto__`, and `constructor` to prevent NoSQL operator injection and prototype pollution.

## 4. Multi-Tenant & RBAC Isolation
- `requireAuth` verifies JWT and checks active user status in MongoDB.
- `requireRoles(...roles)` enforces role-based permissions across all 6 roles (`SUPER_ADMIN`, `COLLEGE_ADMIN`, `PLACEMENT_OFFICER`, `DEPARTMENT_STAFF`, `RECRUITER`, `STUDENT`).
- `requireTenant` enforces `collegeId` scoping on every non-`SUPER_ADMIN` request and rejects cross-tenant `collegeId` parameters with `403 CROSS_TENANT_FORBIDDEN`.
- All tenant-owned queries filter explicitly by `collegeId`.

## 5. CSV Export & Optional AI Guard
- CSV exports neutralize spreadsheet formula-injection prefixes (`=`, `+`, `-`, `@`) and set `Cache-Control: no-store`.
- `ENABLE_AI_FEATURES=false` by default; no core placement flow depends on external AI API keys.

## 6. Dependency Audit (`npm audit --omit=dev`)
- Audited production dependencies with `npm audit --omit=dev`:
  - `mongodb` (via `mongoose` 8.x): 2 critical/high advisories (SRV/OIDC/timeout); upgrading requires breaking major bump to `mongoose@9.x` (tracked for major upgrade window; mitigated by non-OIDC Atlas URI & strict timeout/env config).
  - `zod` (`<4.6.6`): 1 high advisory on oversized constrained collections; mitigated by Express `2mb` JSON body limit and bounded array/pagination schemas (`max(200)` / `max(500)`).

