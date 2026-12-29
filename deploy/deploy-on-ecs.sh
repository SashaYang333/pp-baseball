#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# ECS 零停机/自动探活/自动刷缓存部署脚本（供 GitHub Actions SSH 调用或手动执行）
#
# 用法：
#   bash /opt/ppbaseball/deploy/deploy-on-ecs.sh <prod|staging> <image_tag>
#
# 执行流程：
#   1. 拉取新镜像
#   2. 启动/更新目标应用容器
#   3. 执行 Prisma 数据库迁移（prisma migrate deploy）
#   4. 轮询 GET /api/health 直至返回 200（验证应用与 PostgreSQL 连通）
#   5. 调用 POST /api/glossary/revalidate（immediate: true）立即清除构建期缓存
#   6. 清理悬空旧镜像，防止撑爆 40G 系统盘
# ==============================================================================

TARGET_ENV="${1:-}"
IMAGE_TAG="${2:-}"
APP_ROOT="${APP_ROOT:-/opt/ppbaseball}"

if [[ "${TARGET_ENV}" != "prod" && "${TARGET_ENV}" != "staging" ]]; then
  echo "Usage: $0 <prod|staging> <image_tag>"
  exit 1
fi

if [[ -z "${IMAGE_TAG}" ]]; then
  echo "[deploy] Missing image tag."
  exit 1
fi

cd "${APP_ROOT}"

if [[ "${TARGET_ENV}" == "prod" ]]; then
  SERVICE_NAME="app-prod"
  APP_PORT="3000"
  ENV_FILE="${APP_ROOT}/.env.prod"
else
  SERVICE_NAME="app-staging"
  APP_PORT="3001"
  ENV_FILE="${APP_ROOT}/.env.staging"
fi

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "[deploy] Missing runtime env file: ${ENV_FILE}"
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "${APP_ROOT}/.env.infra"
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

# Override image tag AFTER sourcing .env.infra so CI's exact SHA tag always wins
if [[ "${TARGET_ENV}" == "prod" ]]; then
  export PROD_IMAGE="${IMAGE_TAG}"
else
  export STAGING_IMAGE="${IMAGE_TAG}"
fi

echo "[1/5] Pulling image ${IMAGE_TAG} for ${SERVICE_NAME}..."
docker compose --env-file "${APP_ROOT}/.env.infra" pull "${SERVICE_NAME}"

echo "[2/5] Running Prisma database migrations against ${TARGET_ENV}..."
docker compose --env-file "${APP_ROOT}/.env.infra" run --rm --no-deps \
  "${SERVICE_NAME}" \
  /prisma-cli/node_modules/.bin/prisma migrate deploy

echo "[3/5] Starting updated container ${SERVICE_NAME}..."
docker compose --env-file "${APP_ROOT}/.env.infra" up -d --no-deps "${SERVICE_NAME}"

echo "[4/5] Waiting for http://127.0.0.1:${APP_PORT}/api/health to report healthy..."
HEALTHY=0
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1; then
    HEALTHY=1
    break
  fi
  sleep 2
done

if [[ "${HEALTHY}" -ne 1 ]]; then
  echo "[deploy] Health check failed for ${SERVICE_NAME}! Recent container logs:"
  docker compose --env-file "${APP_ROOT}/.env.infra" logs --tail=80 "${SERVICE_NAME}"
  exit 1
fi
echo "[deploy] Health check passed."

echo "[5/5] Immediately revalidating glossary cache so runtime DB data replaces build-time cache..."
if [[ -z "${GLOSSARY_REVALIDATE_SECRET:-}" ]]; then
  echo "[deploy] ERROR: GLOSSARY_REVALIDATE_SECRET is not set in ${ENV_FILE}"
  exit 1
fi

curl -fsS -X POST "http://127.0.0.1:${APP_PORT}/api/glossary/revalidate" \
  -H "x-revalidate-secret: ${GLOSSARY_REVALIDATE_SECRET}" \
  -H "Content-Type: application/json" \
  -d '{"immediate":true}'
echo ""

if docker ps --format '{{.Names}}' | grep -qx "pp-baseball-caddy"; then
  echo "[deploy] Reloading Caddy config..."
  docker exec pp-baseball-caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null || true
fi

echo "[deploy] Pruning dangling Docker images to protect 40G disk..."
docker image prune -f >/dev/null || true

echo "[deploy] ${SERVICE_NAME} (${IMAGE_TAG}) deployed successfully!"
