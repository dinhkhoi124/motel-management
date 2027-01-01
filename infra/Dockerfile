# Development: compose.yaml mounts the source over these.
FROM node:24-alpine AS be
WORKDIR /app/be
COPY be/package.json be/package-lock.json ./
RUN npm ci
COPY be/ ./
CMD ["npm", "run", "dev"]

FROM node:24-alpine AS fe
WORKDIR /app/fe
COPY fe/package.json fe/package-lock.json ./
RUN npm ci
COPY fe/ ./
CMD ["npm", "run", "dev", "--", "--host"]

# Server images.
FROM be AS api-build
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS api
WORKDIR /app/be
ENV NODE_ENV=production
COPY --from=api-build /app/be/package.json ./
COPY --from=api-build /app/be/node_modules node_modules
COPY --from=api-build /app/be/dist dist
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
USER node
EXPOSE 8370
CMD ["node", "dist/main.js"]

FROM fe AS web-build
RUN npm run build

FROM caddy:2-alpine AS web
COPY infra/server/Caddyfile /etc/caddy/Caddyfile
COPY --from=web-build /app/fe/dist /srv
