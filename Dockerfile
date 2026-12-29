FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-fund --no-audit
COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST_BIND=0.0.0.0 PORT=4173
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json server.mjs accounts.mjs ./
RUN mkdir -p /app/.data && chown node:node /app/.data
COPY src/engine.mjs src/incidents.mjs src/languages.mjs src/speakers.mjs src/speech.mjs src/tts.mjs ./src/
USER node
EXPOSE 4173
CMD ["node","server.mjs"]
