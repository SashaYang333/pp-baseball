#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# 阿里云杭州 Ubuntu 24.04 ECS（2C2G / 40G 盘）一键初始化脚本
#
# 功能：
#   1. 开启 4GB Swap（防止 2G 内存突发 OOM）
#   2. 安装 Docker + Docker Compose v2 插件
#   3. 配置 Docker 日志轮转上限（防止撑爆 40G 盘）
#   4. 创建 /opt/pp-baseball 目录结构
#   5. 注册每日凌晨 03:00 PostgreSQL 自动压缩备份 cron
#
# 执行方式（以 root 身份在 ECS 上运行）：
#   bash /opt/pp-baseball/deploy/init-ecs.sh
# ==============================================================================

APP_ROOT="/opt/pp-baseball"

if [[ "${EUID}" -ne 0 ]]; then
  echo "[init-ecs] Please run as root (sudo bash $0)"
  exit 1
fi

echo "[1/5] Configuring 4GB swap file..."
if ! swapon --show | grep -q "/swapfile"; then
  if [[ ! -f /swapfile ]]; then
    fallocate -l 4G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=4096 status=progress
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
  if ! grep -q "^/swapfile " /etc/fstab; then
    echo "/swapfile none swap sw 0 0" >> /etc/fstab
  fi
  sysctl -w vm.swappiness=15 >/dev/null
  if ! grep -q "^vm.swappiness=" /etc/sysctl.conf; then
    echo "vm.swappiness=15" >> /etc/sysctl.conf
  fi
  echo "[init-ecs] 4GB swap enabled."
else
  echo "[init-ecs] Swap already active, skipping."
fi

echo "[2/5] Installing Docker & Docker Compose plugin..."
if ! command -v docker >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg lsb-release
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://mirrors.aliyun.com/docker-ce/linux/ubuntu \
    $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
else
  echo "[init-ecs] Docker already installed: $(docker --version)"
fi

echo "[3/5] Configuring Docker daemon log rotation (protect 40G disk)..."
mkdir -p /etc/docker
if [[ ! -f /etc/docker/daemon.json ]]; then
  cat > /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "20m",
    "max-file": "3"
  }
}
EOF
  systemctl restart docker
else
  echo "[init-ecs] /etc/docker/daemon.json already exists, leaving untouched."
fi

echo "[4/5] Preparing ${APP_ROOT} directory structure..."
mkdir -p "${APP_ROOT}/deploy/postgres" "${APP_ROOT}/backups"
chmod 700 "${APP_ROOT}/backups"
chmod +x "${APP_ROOT}/deploy/backup-pg.sh" "${APP_ROOT}/deploy/deploy-on-ecs.sh" "${APP_ROOT}/deploy/postgres/init-dbs.sh" 2>/dev/null || true

echo "[5/5] Registering daily PostgreSQL backup cron job..."
CRON_LINE="0 3 * * * ${APP_ROOT}/deploy/backup-pg.sh >> /var/log/pp-baseball-backup.log 2>&1"
(crontab -l 2>/dev/null | grep -v "backup-pg.sh" || true; echo "${CRON_LINE}") | crontab -

echo "==================================================================="
echo "[init-ecs] Initialization complete!"
echo "Next steps:"
echo "  1. Fill ${APP_ROOT}/.env.infra, ${APP_ROOT}/.env.prod, ${APP_ROOT}/.env.staging (chmod 600)"
echo "  2. Start infra + app: cd ${APP_ROOT} && docker compose --env-file .env.infra up -d"
echo "  3. Configure GitHub Actions Secrets for automated CI/CD."
echo "==================================================================="
