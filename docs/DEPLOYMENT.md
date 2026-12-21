# Production Deployment Guide (MongoDB Atlas + Brevo + Render + Vercel)

## 1. MongoDB Atlas Setup
1. Create a free/shared M0 or dedicated cluster on MongoDB Atlas.
2. Create a database user with `readWrite` access to the `placementos` database.
3. Configure Network Access (allow Render outbound IPs or `0.0.0.0/0` with strong credentials).
4. Copy the connection string:
   `mongodb+srv://<user>:<password>@<cluster>.mongodb.net/placementos?retryWrites=true&w=majority`

## 2. Brevo Transactional Email Setup
1. Create a Brevo account and verify your sender email/domain.
2. Generate an API v3 key (`BREVO_API_KEY`).
3. Set `BREVO_SENDER_EMAIL` and `BREVO_SENDER_NAME=PlacementOS`.
*(Note: In local development, leaving `BREVO_API_KEY` empty safely logs OTPs to the server console.)*

## 3. Render Backend Deployment (`render.yaml`)
1. Connect your repository to Render and use the root `render.yaml` blueprint (or create a Web Service):
   - **Build Command:** `npm ci && npm run build --workspace=shared && npm run build --workspace=backend`
   - **Start Command:** `npm run start --workspace=backend`
   - **Health Check Path:** `/api/v1/health`
2. Set Environment Variables on Render:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_ACCESS_SECRET=<random-64-char-hex>`
   - `JWT_REFRESH_SECRET=<random-64-char-hex>`
   - `CORS_ORIGIN=https://your-app.vercel.app`
   - `BREVO_API_KEY=<your-brevo-key>`
   - `BREVO_SENDER_EMAIL=noreply@yourdomain.com`
   - `ENABLE_AI_FEATURES=false`

## 4. Vercel Frontend Deployment (`frontend/vercel.json`)
1. Import the repository in Vercel with **Root Directory** set to `frontend` (or monorepo root with build command `npm run build --workspace=shared && npm run build --workspace=frontend` and output directory `frontend/dist`).
2. Set Environment Variable on Vercel:
   - `VITE_API_BASE_URL=https://your-render-api.onrender.com/api/v1`
3. Deploy — `frontend/vercel.json` handles SPA rewrites and security headers.

## 5. Post-Deploy Smoke Test
```bash
curl -s https://your-render-api.onrender.com/api/v1/health
```
Expected response:
```json
{"status":"ok","service":"placementos-mern-api","aiEnabled":false}
```
