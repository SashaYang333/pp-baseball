# syntax=docker/dockerfile:1.7

# ==============================================================================
# Stage 1: Install workspace dependencies
# ==============================================================================
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
  pnpm install --frozen-lockfile

# ==============================================================================
# Stage 2: Offline Next.js standalone build (builder ONLY sets SKIP_DB_PREBUILD=true)
# ==============================================================================
FROM node:22-alpine AS builder
RUN apk add --no-cache libc6-compat
WORKDIR /app

RUN corepack enable && corepack prepare pnpm@12.21.0 --activate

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
  pnpm exec prisma generate && pnpm build

# ==============================================================================
# Stage 3: Minimal Prisma CLI layer for 100% offline `prisma migrate deploy` on ECS
# ==============================================================================
FROM node:22-alpine AS prisma-cli
RUN apk add --no-cache libc6-compat
WORKDIR /prisma-cli
RUN npm init -y >/dev/null 2>&1 \
  && npm install --no-audit --no-fund prisma@7.10.1 dotenv@18.0.10

# ==============================================================================
# Stage 4: Production runtime image (NEVER sets SKIP_DB_PREBUILD!)
# ==============================================================================
FROM node:22-alpine AS runner
RUN apk add --no-cache libc6-compat curl
WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Include Prisma schema/migrations + minimal offline CLI so ECS deploys can run
# `/prisma-cli/node_modules/.bin/prisma migrate deploy` without internet access
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
COPY --from=prisma-cli /prisma-cli /prisma-cli

# Link offline Prisma CLI config dependencies so `/app/prisma.config.ts` resolves them
RUN mkdir -p /app/node_modules/@prisma /app/uploads/feedback \
  && ([ -e /app/node_modules/dotenv ] || ln -s /prisma-cli/node_modules/dotenv /app/node_modules/dotenv) \
  && ([ -e /app/node_modules/prisma ] || ln -s /prisma-cli/node_modules/prisma /app/node_modules/prisma) \
  && ([ -e /app/node_modules/@prisma/config ] || ln -s /prisma-cli/node_modules/@prisma/config /app/node_modules/@prisma/config) \
  && chown -R nextjs:nodejs /app/uploads

USER nextjs

# Verify offline Prisma CLI loads `/app/prisma.config.ts` cleanly at image build time
RUN DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" /prisma-cli/node_modules/.bin/prisma validate

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
