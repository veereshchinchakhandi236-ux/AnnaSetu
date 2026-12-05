# AnnaSetu Production & Development Deployment Guide

## 1. Repository & Service Architecture

AnnaSetu uses strictly separated Node.js packages with **no root `package.json`**:
- `backend/` (`annasetu-backend`): Express + TypeScript (`src/` -> `dist/`) + Socket.IO REST & WebSocket server on port `5000`.
- `frontend/` (`annasetu-frontend`): React 18 + Vite 5 + Tailwind CSS + Leaflet/Recharts SPA on port `3000` (development) or built to `frontend/dist/` (production static bundle).

---

## 2. Environment Variables

### Backend (`backend/.env`)
Configure the following variables before starting `backend`:

| Variable | Required | Default (Dev) | Purpose |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `5000` | HTTP + Socket.IO server listen port. |
| `NODE_ENV` | Recommended | `development` | Set to `production` in deployed environments. |
| `JWT_SECRET` | **Yes (Prod)** | Fallback dev string | Strong random secret used to sign/verify JWT auth tokens and Socket.IO handshakes. |
| `CLIENT_URL` | Recommended | `http://localhost:3000` | Allowed frontend origin URL. |
| `DATABASE_URL` | Optional (now) | `""` | PostgreSQL/PostGIS connection string when switching storage driver beyond embedded JSON (`backend/data/foodrescue_db.json`). |
| `GEMINI_API_KEY` | Optional | `""` | Google Gemini API key for FreshCheck AI / RescueAI enhancement. Platform falls back gracefully to deterministic local vision & database rule engines when unset. |
| `OPENAI_API_KEY` | Optional | `""` | Optional secondary AI key checked in config/system health. |

### Frontend (`frontend/.env` / Build-time Vite Env)

| Variable | Default (Dev) | Purpose |
| :--- | :--- | :--- |
| `VITE_API_URL` | `""` (empty) | When empty in dev/single-origin hosting, requests use relative `/api`, `/uploads`, `/socket.io`. Set to deployed backend origin (e.g. `https://api.annasetu.org`) when hosting frontend on a separate static CDN/domain. |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:5000` | Vite dev server proxy target for `/api`, `/uploads`, `/socket.io`, plus local auto-boot target for `autoLocalBackendPlugin`. |

---

## 3. Local Development Setup

### Prerequisites
- Node.js `>= 18.x` (verified on Node `20+` types) and npm.

### Install Dependencies (Separately)
```powershell
cd backend
npm install
npm run build

cd ..\frontend
npm install
```

### Running Locally
Because `frontend/vite.config.ts` includes `autoLocalBackendPlugin` (`apply: 'serve'`), starting the frontend automatically checks `127.0.0.1:5000` and launches the backend (`dist/index.js` if built, otherwise `tsx src/index.ts`) if not already running:

```powershell
# Recommended: build backend first so dist/index.js matches latest TypeScript sources
cd backend
npm run build

# Start frontend dev server on http://localhost:3000 (auto-starts backend on 5000)
cd ..\frontend
npm run dev
```

Or run both explicitly in two terminals:
```powershell
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm run dev
```

---

## 4. Production Build & Deployment Options

### Option A: Single-Host Deployment (Backend Serves Frontend Static Build)
`backend/src/index.ts` automatically checks `../frontend/dist` and serves it alongside `/api`, `/uploads`, and `/socket.io` if present:

1. Build Frontend & Backend:
   ```powershell
   cd frontend
   npm ci
   npm run build

   cd ..\backend
   npm ci
   npm run build
   ```
2. Set production `backend/.env` (`PORT=5000`, strong `JWT_SECRET`, `NODE_ENV=production`).
3. Ensure persistent storage volumes cover:
   - `backend/data/foodrescue_db.json` (active JSON datastore backup/mount)
   - `backend/uploads/` (donation photos and `food_assessments/` images)
4. Start backend behind Nginx / Caddy / reverse proxy with WebSocket upgrade enabled (`/socket.io`):
   ```powershell
   cd backend
   npm start
   ```

### Option B: Split Hosting (Vercel/Netlify/Nginx CDN + Dedicated Node Backend)
1. Deploy `backend/` to a persistent Node host (e.g., Railway, Render, Fly.io, Ubuntu VM + PM2/systemd) with persistent disks attached to `backend/data` and `backend/uploads`.
2. Build `frontend/` with `VITE_API_URL=https://your-backend-domain.com`:
   ```powershell
   cd frontend
   npm run build
   ```
3. Serve `frontend/dist/` with SPA fallback (`try_files $uri /index.html;`). Note `autoLocalBackendPlugin` is disabled cleanly during Vite production builds (`apply: 'serve'`).

---

## 5. Production Readiness & Post-Deploy Checklist

- Verify `GET /api/health` returns `200 { status: "ok" }`.
- Verify `/api/admin/health` (as authenticated admin) confirms writable `data_dir` and background `ExpiryService` scheduler active (`interval: 60s`).
- Verify WebSocket upgrades succeed on `/socket.io` (Nginx `Upgrade` + `Connection "upgrade"` headers configured).
- Schedule daily snapshots of `backend/data/foodrescue_db.json` and `backend/uploads/` before/during PostgreSQL/PostGIS migration.
- Confirm external HTTPS tile connectivity (`server.arcgisonline.com` & `tile.openstreetmap.org`) from client browsers when opening `/map`.
