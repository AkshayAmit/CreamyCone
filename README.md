# CreamyCone

A production-ready Node.js and Express ice cream ordering app with a storefront, admin dashboard, MongoDB Atlas support, JSON fallback storage, CORS configuration, and Docker support.

## Project Structure

```text
.
├── server.js
├── src/
│   ├── app.js
│   ├── config/
│   │   ├── cors.js
│   │   └── env.js
│   ├── data/
│   │   └── menu.js
│   ├── lib/
│   │   └── store.js
│   └── routes/
│       └── api.js
├── build.js
├── seed.js
├── ice_cream.html
├── admin.html
├── index.html
├── Dockerfile
└── .env.example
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

Important variables:

```env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0
CLIENT_URL=http://localhost:3000
DB_ADAPTER=json
DATA_DIR=./data
MONGO_URI=
MONGO_DB_NAME=creamycone
MOCK_PAYMENT=true
ADMIN_PIN=1234
```

`CLIENT_URL` can be a comma-separated list if you need to allow more frontend origins during development.

For permanent online order storage, use MongoDB Atlas and set:

```env
DB_ADAPTER=mongo
MONGO_URI=mongodb+srv://<username>:<password>@<cluster-url>/creamycone?retryWrites=true&w=majority
MONGO_DB_NAME=creamycone
```

Keep `MONGO_URI` only in Render environment variables. Do not paste it into GitHub.

## Scripts

```bash
npm start      # start Express on PORT
npm run dev    # start Express with node --watch
npm run build  # copy static assets to dist/
npm run seed   # reset the JSON data store
```

## Docker

```bash
docker build -t app .
docker run -p 3000:3000 app
```

The Dockerfile sets production defaults with `ENV`, including `PORT=3000`, `HOST=0.0.0.0`, and `CLIENT_URL=http://localhost:3000`.

## Render

Use these settings for a Node web service:

```text
Build Command: npm ci --omit=dev
Start Command: npm start
```

If your GitHub repository contains an extra nested `CreamyCone-main` folder, set Render's Root Directory to:

```text
CreamyCone-main
```

If the repository root directly contains `server.js`, `package.json`, `src/`, and the HTML files, leave Root Directory blank.

To use MongoDB Atlas on Render, add or update these environment variables:

```text
DB_ADAPTER=mongo
MONGO_URI=<your MongoDB Atlas connection string>
MONGO_DB_NAME=creamycone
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
