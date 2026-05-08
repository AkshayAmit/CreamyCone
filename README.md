# CreamyCone

A production-ready Node.js and Express ice cream ordering app with a storefront, admin dashboard, MongoDB Atlas storage, CORS configuration, and Docker support.

## Project Structure

```text
.
|-- server.js
|-- build.js
|-- seed.js
|-- ice_cream.html
|-- admin.html
|-- index.html
|-- Dockerfile
|-- render.yaml
|-- package.json
`-- .env.example
```

## Requirements

- Node.js 20.19 or newer
- npm
- Docker, only if you want to run the container

## Local Setup

```bash
npm install
npm start
```

Open:

```text
http://localhost:3000/
http://localhost:3000/admin.html
http://localhost:3000/api/health
```

Default admin PIN:

```text
1234
```

## Environment

Create `.env` from `.env.example` when needed:

```bash
copy .env.example .env
```

Production MongoDB example:

```env
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
CLIENT_URL=http://localhost:3000
DB_ADAPTER=mongo
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/creamycone?retryWrites=true&w=majority
MONGO_DB_NAME=creamycone
MOCK_PAYMENT=true
ADMIN_PIN=<a private PIN>
```

Keep `MONGO_URI` only in local `.env`, Docker secrets, or Render environment variables. Do not paste it into GitHub.

When `DB_ADAPTER=mongo`, the server never falls back to local JSON. If MongoDB Atlas is unavailable, startup fails or API writes return a database-specific `503` response so orders are not silently stored on disk.

Use `DB_ADAPTER=json` only for temporary offline development.

## Scripts

```bash
npm start      # start Express on PORT
npm run dev    # start Express with node --watch
npm run build  # copy static assets to dist/
npm run seed   # reset the selected data store
```

## Docker

```bash
docker build -t app .
docker run -p 3000:3000 --env-file .env app
```

The Dockerfile sets production defaults with `DB_ADAPTER=mongo`. Pass `MONGO_URI`, `MONGO_DB_NAME`, and `ADMIN_PIN` through environment variables.

## Render

Use these settings for a Node web service:

```text
Build Command: npm ci --omit=dev
Start Command: npm start
```

If the repository root directly contains `server.js`, `package.json`, and the HTML files, leave Render's Root Directory blank.

To use MongoDB Atlas on Render, add or update these environment variables:

```text
DB_ADAPTER=mongo
MONGO_URI=<your MongoDB Atlas connection string>
MONGO_DB_NAME=creamycone
CLIENT_URL=https://creamycone-4.onrender.com
ADMIN_PIN=<a private PIN>
```

## API

- `GET /api/health`
- `GET /api/config`
- `GET /api/menu`
- `POST /api/orders`
- `POST /api/payments/verify`
- `POST /api/inquiries`
- `GET /api/admin/orders`
- `GET /api/admin/inquiries`
- `PATCH /api/admin/orders/:id`
- `PATCH /api/admin/inquiries/:id`

Admin routes require the `X-Admin-Pin` header.
