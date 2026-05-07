# BEAUTY Salon Node App

Express backend for the BEAUTY Salon frontend. The server serves the static pages from `public/` and exposes JSON APIs under `/api`.

## Local Run

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Render Deploy

Use the included `render.yaml` blueprint, or set these manually in Render:

```bash
Build Command: npm run render-build
Start Command: node server.js
Health Check Path: /api/health
```

Required environment variables:

```bash
NODE_ENV=production
DATA_FILE=data/salon_state.json
```

Do not upload your local `.env` file. Add secrets only in the Render dashboard if you need them.

## Docker Run

```bash
docker build -t app .
docker run -p 3000:3000 app
```

## Environment

Copy `.env.example` to `.env` for local changes. Defaults are already safe for local development:

```bash
PORT=3000
CLIENT_URL=http://localhost:3000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
DATA_FILE=data/salon_state.json
```

Render sets `PORT` automatically, and the server reads it from `process.env.PORT`.
Same-origin Render requests are allowed automatically, so `CLIENT_URL` and `CORS_ORIGINS` are optional unless you host the frontend somewhere else.
