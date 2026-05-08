# syntax=docker/dockerfile:1

FROM node:22-alpine

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    CLIENT_URL=http://localhost:3000 \
    DB_ADAPTER=mongo \
    MONGO_DB_NAME=creamycone \
    MOCK_PAYMENT=true

COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev --ignore-scripts

COPY --chown=node:node . .
RUN chown -R node:node /app

USER node

EXPOSE 3000

CMD ["node", "server.js"]
