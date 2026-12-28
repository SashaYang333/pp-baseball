#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL 每日定时压缩备份脚本（默认保留最近 14 天）
# 建议通过 root crontab 每日 03:00 执行：
#   0 3 * * * /opt/pp-baseball/deploy/backup-pg.sh >> /var/log/pp-baseball-backup.log 2>&1

BACKUP_DIR="${BACKUP_DIR:-/opt/pp-baseball/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
CONTAINER_NAME="${PG_CONTAINER_NAME:-pp-baseball-pg}"
PG_SUPERUSER="${POSTGRES_USER:-postgres}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

for DB_NAME in pp_baseball_prod umami; do
  OUT_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"
  echo "[backup] Dumping ${DB_NAME} -> ${OUT_FILE}"
  docker exec "${CONTAINER_NAME}" pg_dump -U "${PG_SUPERUSER}" -Fc "${DB_NAME}" > "${OUT_FILE}"
  chmod 600 "${OUT_FILE}"
done

# 清理过期备份，避免占满 40G 系统盘
find "${BACKUP_DIR}" -type f -name "*.dump" -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] Done at $(date -Is). Current backup usage:"
du -sh "${BACKUP_DIR}"

# 顺手检查反馈图片上传目录占用（硬配额默认 2 GB，超过 1.6 GB 打印告警）
APP_CONTAINER="${APP_CONTAINER_NAME:-pp-baseball-prod}"
if docker ps --format '{{.Names}}' | grep -qx "${APP_CONTAINER}"; then
  UPLOAD_KB="$(docker exec "${APP_CONTAINER}" du -sk /app/uploads 2>/dev/null | awk '{print $1}' || echo 0)"
  UPLOAD_MB="$((UPLOAD_KB / 1024))"
  echo "[backup] Feedback uploads usage: ${UPLOAD_MB} MB / 2048 MB"
  if [[ "${UPLOAD_MB}" -ge 1638 ]]; then
    echo "[WARN] Feedback uploads exceeded 80% of 2 GB quota! Consider calling POST /api/admin/feedback/cleanup"
  fi
fi
