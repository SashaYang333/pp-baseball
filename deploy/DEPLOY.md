# PP Baseball 杭州 ECS（2C2G / Ubuntu 24.04）部署指南

## 1. 安全组配置（阿里云控制台）
- **未完成 ICP 备案前**：仅放行 `22`（SSH）。绝对不要对公网放行 `5432`、`3000`、`3001`、`3002`。
- **完成 ICP 备案后**：额外放行 `80` 和 `443`（TCP/UDP）。

## 2. 首次初始化 ECS（约 5 分钟）
登录杭州 ECS（root 用户）：
```bash
mkdir -p /opt/ppbaseball
cd /opt/ppbaseball
```
将本仓库的 `docker-compose.yml` 与 `deploy/` 目录上传（或 `git clone`）到 `/opt/ppbaseball`，然后执行：
```bash
bash /opt/ppbaseball/deploy/init-ecs.sh
```
接着根据模板创建并填写三份私密环境文件（务必 `chmod 600`）：
```bash
cp deploy/env.infra.example .env.infra
cp deploy/env.prod.example .env.prod
cp deploy/env.staging.example .env.staging
chmod 600 .env.infra .env.prod .env.staging
# 用 nano / vim 填入强密码（可用 `openssl rand -hex 24` 生成）
```

## 3. 首次启动 PostgreSQL 与导入初始数据（Seed）
1. 先启动 PostgreSQL（会自动创建 `pp_baseball_prod`、`pp_baseball_staging`、`umami` 三个库）：
   ```bash
   cd /opt/ppbaseball
   docker compose --env-file .env.infra up -d postgres umami
   ```
2. 在你本地开发电脑通过 SSH 隧道连上线上 PG，一次性执行建表迁移和 Seed 数据导入：
   ```bash
   # 终端 1：建立本地到 ECS 的加密隧道（不暴露 5432 端口）
   ssh -L 15432:127.0.0.1:5432 root@你的ECS公网IP

   # 终端 2：执行迁移与术语/题库种子导入（分别对 prod 和 staging 执行一次）
   $env:DATABASE_URL="postgresql://pp_prod:生产密码@127.0.0.1:15432/pp_baseball_prod?schema=public"
   pnpm db:migrate:deploy
   pnpm db:seed
   ```

## 4. 配置 GitHub Actions CI/CD（全自动构建与发版）
在阿里云开通 **容器镜像服务 ACR（个人版免费）**，在杭州地域创建命名空间和 `ppbaseball` 仓库。

在 GitHub 仓库 → **Settings → Secrets and variables → Actions**：

### Secrets（敏感凭证）
| 名称 | 说明 |
| :--- | :--- |
| `ACR_REGISTRY` | 例如 `registry.cn-hangzhou.aliyuncs.com` |
| `ACR_NAMESPACE` | 你在阿里云 ACR 创建的命名空间 |
| `ACR_USERNAME` | ACR 访问账号 |
| `ACR_PASSWORD` | ACR 固定密码 |
| `ECS_HOST` | 杭州 ECS 公网 IP |
| `ECS_SSH_PORT` | SSH 端口（默认 `22`） |
| `ECS_USER` | 例如 `root` |
| `ECS_SSH_PRIVATE_KEY` | 用于登录 ECS 的专用 SSH 私钥（对应公钥写入 ECS `~/.ssh/authorized_keys`） |

### Variables（非敏感前端构建变量）
| 名称 | 示例 |
| :--- | :--- |
| `PROD_SITE_URL` | `https://ppbaseball.cn` |
| `STAGING_SITE_URL` | `https://test.ppbaseball.cn` |
| `PROD_UMAMI_WEBSITE_ID` | 在 Umami 后台建好站点后获得的 Website ID |
| `PROD_UMAMI_DOMAINS` | `ppbaseball.cn,www.ppbaseball.cn` |
| `NEXT_PUBLIC_UMAMI_SCRIPT_URL` | `/u/script.js` |
| `NEXT_PUBLIC_ENABLE_QUIZ` | `false`（待实战题库上线时改 `true`） |

推送 `test`（或 `staging`）分支 → 自动部署测试容器（`app-staging`）；合并到 `main` 分支 → 自动部署生产容器、执行 `prisma migrate deploy`、探活 `/api/health` 并自动立即刷新术语缓存！

## 5. 未备案前调试 & 备案后切 HTTPS
* **未备案前**：本机执行：
  ```bash
  ssh -L 3000:127.0.0.1:3000 -L 3001:127.0.0.1:3001 -L 3002:127.0.0.1:3002 root@你的ECS公网IP
  ```
  浏览器打开 `http://localhost:3000`（生产）、`http://localhost:3001`（测试）、`http://localhost:3002`（Umami 默认账密 `admin` / `umami`，**首次登录务必立刻改强密码**）。
* **备案通过后**：
  1. 域名 DNS 添加 A 记录指向 ECS 公网 IP（主域名、`test` 子域名、`stats` 子域名）。
  2. 修改 `/opt/ppbaseball/.env.infra` 中的 `CADDYFILE_PATH=./deploy/Caddyfile` 及对应域名与 `STAGING_BASIC_AUTH_HASH`。
  3. 阿里云安全组放行 `80` 和 `443`，执行 `docker compose --env-file .env.infra up -d caddy`，Caddy 自动签发并续期 Let's Encrypt HTTPS 证书。
