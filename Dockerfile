FROM scratch AS source
COPY apps ./apps
COPY packages ./packages
COPY eslint.config.js tsconfig.json vitest.config.ts ./

FROM node:24-bookworm-slim AS dependencies
WORKDIR /app

COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global --no-audit --no-fund "$(node -p 'require("./package.json").packageManager')" \
    && chown node:node /app

COPY --chown=node:node apps/web/package.json ./apps/web/
COPY --chown=node:node packages/learning-engine/package.json ./packages/learning-engine/
COPY --chown=node:node packages/music-engine/package.json ./packages/music-engine/
COPY --chown=node:node packages/storage/package.json ./packages/storage/

USER node
RUN pnpm install --frozen-lockfile

FROM dependencies AS e2e
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
USER root
RUN pnpm --filter @zyphonia/web exec playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
USER node
COPY --from=source --chown=node:node / /app/
CMD ["pnpm", "test:e2e"]

FROM dependencies AS web
COPY --from=source --chown=node:node / /app/
EXPOSE 5173
CMD ["pnpm", "--filter", "@zyphonia/web", "exec", "vite", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
