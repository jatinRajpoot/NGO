# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=cache,target=/app/.next/cache npm run build

FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=8080

# The runtime only needs the Node binary. Removing npm, npx, yarn, and corepack
# shrinks the attack surface and keeps their bundled dependencies out of image
# vulnerability scans.
RUN rm -rf \
      /usr/local/lib/node_modules/npm \
      /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm \
      /usr/local/bin/npx \
      /usr/local/bin/corepack \
      /usr/local/bin/yarn \
      /usr/local/bin/yarnpkg

# Copy only the Next.js standalone server output (traced minimal production
# dependencies, no devDependencies like Playwright, and no build cache).
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Writable runtime directories for the Next.js image optimizer cache and local
# fallback storage; application source and binaries remain root-owned read-only.
RUN mkdir -p /app/.next/cache /app/.data && chown -R node:node /app/.next/cache /app/.data

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || '8080') + '/api/health/').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"]

# Run the standalone Next.js server directly as PID 1 for faster Cloud Run cold
# starts and clean SIGTERM handling.
CMD ["node", "server.js"]
