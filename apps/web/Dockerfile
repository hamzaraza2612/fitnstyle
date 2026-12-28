# syntax=docker/dockerfile:1.7
# FitNStyle web (website + SaaS app + API routes). Build from the repo root:
#   docker build -f apps/web/Dockerfile -t fitnstyle-web .
# Faster rebuilds: npm downloads and the Next.js build cache are kept between builds (BuildKit cache mounts),
# and the npm step only reruns when package files change.
# Fastest: don't build on the server at all; GitHub builds the image (see docs/DOCKER.md, "Ready-made image").
FROM node:22-alpine AS deps
WORKDIR /repo
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY apps/web/package.json apps/web/
RUN --mount=type=cache,target=/root/.npm npm ci --workspaces --include-workspace-root --ignore-scripts --no-audit --no-fund --prefer-offline

FROM node:22-alpine AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /repo/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY packages/core packages/core
COPY apps/web apps/web
RUN --mount=type=cache,target=/repo/apps/web/.next/cache npm run build -w apps/web

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build --chown=app:app /repo/apps/web/.next/standalone ./
COPY --from=build --chown=app:app /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=app:app /repo/apps/web/public ./apps/web/public
USER app
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --retries=5 CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "apps/web/server.js"]
