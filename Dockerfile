# syntax=docker/dockerfile:1.7
#
# Business Management: production image (Next.js standalone server).
#
#   docker build -t business-management .                    # runtime image (default target)
#   docker build -t business-management-migrate --target migrate .
#
# Targets:
#   runtime (default)  small image: node + .next/standalone, no Prisma CLI, non-root user
#   migrate            has the full toolchain: `prisma migrate deploy` (default) or `npm run db:seed`
#
# See docs/DEPLOY.md.

ARG NODE_IMAGE=node:24-alpine

# ── 1. deps: install every dependency (dev included: next build and the Prisma CLI need them) ──
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
# Prisma's engines need OpenSSL on Alpine.
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
# `postinstall` runs `prisma generate`, which needs the schema.
COPY prisma ./prisma
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

# ── 2. build: next build with output: "standalone" ──
FROM ${NODE_IMAGE} AS build
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Feature flags are inlined into the client bundle at build time. DATABASE_URL is a placeholder
# so the Prisma client can be constructed during the build; nothing connects to it.
ARG NEXT_PUBLIC_FEATURE_FILE_UPLOADS=""
ARG NEXT_PUBLIC_FEATURE_PDF=""
ARG APP_VERSION=""
ENV NEXT_PUBLIC_FEATURE_FILE_UPLOADS=${NEXT_PUBLIC_FEATURE_FILE_UPLOADS} \
    NEXT_PUBLIC_FEATURE_PDF=${NEXT_PUBLIC_FEATURE_PDF} \
    APP_VERSION=${APP_VERSION} \
    NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public"
RUN npx prisma generate && npm run build

# ── 3. migrate: one-off job that applies migrations (and can seed) ──
FROM ${NODE_IMAGE} AS migrate
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json tsconfig.json ./
COPY prisma ./prisma
# The seed script (`npm run db:seed`) runs the real ledger code from src/.
COPY src ./src
COPY messages ./messages
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
USER nextjs
CMD ["npx", "prisma", "migrate", "deploy"]

# ── 4. runtime (default): just the standalone server ──
FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl \
 && addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs \
 && mkdir -p /app/.data && chown nextjs:nodejs /app/.data
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
ARG APP_VERSION=""
ENV APP_VERSION=${APP_VERSION}

COPY --from=build --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=build --chown=nextjs:nodejs /app/public ./public
# Migrations ship with the image for reference/auditing; they are applied by the `migrate` target.
COPY --from=build --chown=nextjs:nodejs /app/prisma ./prisma
# Make sure the generated Prisma client and its native engine are present even if tracing missed them.
COPY --from=build --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build --chown=nextjs:nodejs /app/node_modules/@prisma/client ./node_modules/@prisma/client

USER nextjs
EXPOSE 3000
# Mock S3 objects and the mock mail outbox live here: mount a volume.
VOLUME ["/app/.data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
