# syntax=docker/dockerfile:1.7

# ==============================================================================
# Stage 0: Shared production runtime base (Debian glibc — matches GitHub
# ubuntu-latest for Next.js `sharp` native bindings, and serves as the single
# source of truth for offline Prisma CLI, runtime user, env, and healthcheck).
# NEVER sets SKIP_DB_PREBUILD!
# ==============================================================================
FROM node:22-slim AS runtime-base
WORKDIR /app

# Install minimal runtime OS deps (OpenSSL + CA certs for Prisma CLI schema engine),
# create uid/gid 1001 (`nextjs:nodejs`, matching existing ECS upload volume ownership),
# and install minimal offline Prisma CLI in one stable early layer so Buildx
# `cache-to: type=gha,mode=min` caches it reliably across CI runs.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs \
  && mkdir -p /prisma-cli /app/node_modules/@prisma /app/uploads/feedback \
  && cd /prisma-cli \
  && npm init -y >/dev/null 2>&1 \
  && npm install --no-audit --no-fund prisma@7.10.1 dotenv@18.0.10 \
  && npm cache clean --force \
  && rm -rf /root/.npm /tmp/* \
  && ln -s /prisma-cli/node_modules/dotenv /app/node_modules/dotenv \
  && ln -s /prisma-cli/node_modules/prisma /app/node_modules/prisma \
  && ln -s /prisma-cli/node_modules/@prisma/config /app/node_modules/@prisma/config \
  && chown -R nextjs:nodejs /app/uploads

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]

# ==============================================================================
# Stage 1 (CI target): Fast package-only image from host-built artifacts
# Invoked in CI via:
#   docker build --target runner-prebuilt -f Dockerfile <prepared-context-dir>
# BuildKit skips builder stages completely and caches `runtime-base` under mode=min.
# ==============================================================================
FROM runtime-base AS runner-prebuilt

# Low-frequency files first (remain cached when only app code changes)
COPY --chown=nextjs:nodejs prisma ./prisma
COPY --chown=nextjs:nodejs prisma.config.ts ./prisma.config.ts
COPY public ./public

USER nextjs

# Verify offline Prisma CLI loads `/app/prisma.config.ts` cleanly at image build time
RUN DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" \
  /prisma-cli/node_modules/.bin/prisma validate

# Runtime standalone dependencies (stable across most code-only commits)
COPY --chown=nextjs:nodejs standalone-deps/node_modules ./node_modules

# High-frequency Next.js build output last (~3 MB compressed)
COPY --chown=nextjs:nodejs standalone-app ./
COPY --chown=nextjs:nodejs static ./.next/static

# ==============================================================================
# Stage 2: Shared builder base (used ONLY for standalone local `docker build .`)
# ==============================================================================
FROM node:22-slim AS builder-base
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@12.21.0 --activate

# ==============================================================================
# Stage 3: Install workspace dependencies (local `docker build .` only)
# ==============================================================================
FROM builder-base AS deps

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile

# ==============================================================================
# Stage 4: Offline Next.js standalone build (builder ONLY sets SKIP_DB_PREBUILD=true)
# ==============================================================================
FROM builder-base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Public build-time arguments (safe to bake into client bundle; NEVER put secrets here)
ARG NEXT_PUBLIC_ENABLE_QUIZ=false
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG NEXT_PUBLIC_UMAMI_WEBSITE_ID=
ARG NEXT_PUBLIC_UMAMI_SCRIPT_URL=/u/script.js
ARG NEXT_PUBLIC_UMAMI_DOMAINS=

ENV NEXT_PUBLIC_ENABLE_QUIZ=${NEXT_PUBLIC_ENABLE_QUIZ}
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_UMAMI_WEBSITE_ID=${NEXT_PUBLIC_UMAMI_WEBSITE_ID}
ENV NEXT_PUBLIC_UMAMI_SCRIPT_URL=${NEXT_PUBLIC_UMAMI_SCRIPT_URL}
ENV NEXT_PUBLIC_UMAMI_DOMAINS=${NEXT_PUBLIC_UMAMI_DOMAINS}

# Hard spec invariant: ONLY builder stage enables SKIP_DB_PREBUILD=true for offline build
ENV SKIP_DB_PREBUILD=true
ENV NEXT_TELEMETRY_DISABLED=1

RUN --mount=type=cache,id=nextjs,target=/app/.next/cache \
  pnpm exec prisma generate \
  && pnpm build \
  && mkdir -p /app/.standalone-deps /app/.standalone-app \
  && mv /app/.next/standalone/node_modules /app/.standalone-deps/node_modules \
  && cp -a /app/.next/standalone/. /app/.standalone-app/ \
  && find /app/.standalone-deps -exec touch -h -d '2020-01-01T00:00:00Z' {} +

# ==============================================================================
# Stage 5 (default target for local `docker build .`): Production runtime image
# ==============================================================================
FROM runtime-base AS runner

COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/public ./public

USER nextjs

RUN DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" \
  /prisma-cli/node_modules/.bin/prisma validate

COPY --from=builder --chown=nextjs:nodejs /app/.standalone-deps/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/.standalone-app ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
