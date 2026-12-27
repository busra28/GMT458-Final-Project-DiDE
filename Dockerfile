FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    PORT=3000

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force

COPY --chown=node:node . .
RUN mkdir -p /app/public/uploads \
    && chown -R node:node /app

USER node
EXPOSE 3000

CMD ["node", "index.js"]
