# PP Baseball 杭州 ECS（2C2G / Ubuntu 24.04）部署指南

## 1. 安全组配置（阿里云控制台）
- **未完成 ICP 备案前**：放行 `22`（SSH）；如需通过非标端口直连调试，可按需放行 `8080`（生产）和 `8081`（测试）。绝对不要对公网放行 `5432`、`3000`、`3001`、`3002`。
- **完成 ICP 备案后**：放行 `80` 和 `443`（TCP/UDP），并关闭过渡期用的 `8080` / `8081`。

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
* **未备案前**：
  * 方式 A（非标端口直连，适合 PC/手机随时访问）：阿里云安全组放行 `8080`（生产）和 `8081`（测试），并在 ECS 重建 Caddy 容器以生效端口映射：
    ```bash
    cd /opt/ppbaseball
    docker compose --env-file .env.infra up -d caddy
    ```
    随后访问 `http://<ECS公网IP>:8080`（生产）或 `http://<ECS公网IP>:8081`（测试，不开启 Basic Auth，带 `noindex` 防收录）。
  * 方式 B（SSH 隧道，不暴露端口）：
    ```bash
    ssh -L 3000:127.0.0.1:3000 -L 3001:127.0.0.1:3001 -L 3002:127.0.0.1:3002 root@你的ECS公网IP
    ```
    浏览器打开 `http://localhost:3000`（生产）、`http://localhost:3001`（测试）、`http://localhost:3002`（Umami 默认账密 `admin` / `umami`，**首次登录务必立刻改强密码**）。
* **备案通过后**：按下方第 6 节 TODO 清单逐项切换。

## 6. 域名 ICP 备案完成后 TODO 清单（含 `test.ppbaseball.cn` mTLS 设备证书门禁）

- [ ] **DNS 解析**：添加 A 记录指向杭州 ECS 公网 IP：
  - `ppbaseball.cn`（及 `www.ppbaseball.cn`）
  - `test.ppbaseball.cn`
  - `stats.ppbaseball.cn`
- [ ] **切换正式 Caddyfile & HTTPS**：
  1. 阿里云安全组放行 `80`、`443`（TCP/UDP），关闭过渡期的 `8080`、`8081`。
  2. 修改 ECS 上 `/opt/ppbaseball/.env.infra`：
     ```env
     CADDYFILE_PATH=./deploy/Caddyfile
     PROD_DOMAIN=ppbaseball.cn
     STAGING_DOMAIN=test.ppbaseball.cn
     UMAMI_DOMAIN=stats.ppbaseball.cn
     ACME_EMAIL=你的邮箱
     ```
  3. 重建 Caddy 容器自动签发 Let's Encrypt 证书：
     ```bash
     cd /opt/ppbaseball
     docker compose --env-file .env.infra up -d caddy
     ```
  4. 在 GitHub Actions → Settings → Variables 确认 `PROD_SITE_URL=https://ppbaseball.cn`、`STAGING_SITE_URL=https://test.ppbaseball.cn`。
- [ ] **为 `test.ppbaseball.cn` 开启 mTLS 客户端证书门禁（仅放行自己的 PC 与手机，零密码、不限 Wi-Fi / 4G / 5G）**：
  1. 在 ECS 上生成私人 CA 与两张设备证书（**私钥只放 ECS `/opt/ppbaseball/mtls/`，严禁提交到 Git 仓库**）：
     ```bash
     mkdir -p /opt/ppbaseball/mtls && chmod 700 /opt/ppbaseball/mtls
     cd /opt/ppbaseball/mtls

     # 1) 生成私人 CA（10 年有效期）
     openssl req -x509 -newkey rsa:4096 -sha256 -days 3650 -nodes \
       -keyout ca.key -out ca.crt -subj "/CN=PPBaseball-Staging-CA"

     # 2) 签发家里 PC 设备证书（5 年有效期，按提示设一个导入密码）
     openssl req -newkey rsa:2048 -nodes -keyout pc.key -out pc.csr -subj "/CN=my-home-pc"
     openssl x509 -req -in pc.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out pc.crt -days 1825 -sha256
     openssl pkcs12 -export -out pc.p12 -inkey pc.key -in pc.crt -certfile ca.crt

     # 3) 签发手机设备证书（5 年有效期，iOS/Android 导入兼容参数 -legacy 如 OpenSSL 3 报兼容问题可加上）
     openssl req -newkey rsa:2048 -nodes -keyout phone.key -out phone.csr -subj "/CN=my-phone"
     openssl x509 -req -in phone.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out phone.crt -days 1825 -sha256
     openssl pkcs12 -export -out phone.p12 -inkey phone.key -in phone.crt -certfile ca.crt
     ```
  2. 将 `pc.p12` 导入家里 PC 系统证书存储，将 `phone.p12` 导入手机（iOS 通过描述文件安装；Android 通过设置→安装用户证书）。导入完成后删除传输临时文件。
  3. 在 `docker-compose.yml` 的 `caddy.volumes` 挂载公钥（只挂载 `ca.crt`，不挂载 `ca.key`）：
     ```yaml
     - /opt/ppbaseball/mtls/ca.crt:/etc/caddy/mtls/ca.crt:ro
     ```
  4. 取消 `deploy/Caddyfile` 中 `{$STAGING_DOMAIN}` 块里 `tls { client_auth { ... } }` 的注释，并执行 `docker compose --env-file .env.infra up -d caddy`。
  5. 验证：已装证书的 PC（Chrome/Edge）和手机（Safari/Chrome，注意微信内置浏览器不支持客户端证书）访问 `https://test.ppbaseball.cn` 正常打开；未装证书的设备直接 TLS 握手被拒。
