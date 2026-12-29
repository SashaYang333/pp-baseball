# Project TODO

## 域名 ICP 备案完成后上线清单

> 当前过渡期：ECS 使用 `deploy/Caddyfile.pre-icp`，生产走 `:8080`，测试走 `:8081`（免 Auth，带 `noindex`）。  
> 详细执行命令见 [deploy/DEPLOY.md](deploy/DEPLOY.md#6-域名-icp-备案完成后-todo-清单含-testppbaseballcn-mtls-设备证书门禁)。

- [ ] **DNS 解析生效**：将 `ppbaseball.cn`（及 `www`）、`test.ppbaseball.cn`、`stats.ppbaseball.cn` 的 A 记录指向杭州 ECS 公网 IP。
- [ ] **切换正式 HTTPS**：
  - 阿里云安全组放行 `80`、`443`（TCP/UDP），并关闭过渡期的 `8080`、`8081` 端口。
  - 更新 ECS `/opt/ppbaseball/.env.infra`：`CADDYFILE_PATH=./deploy/Caddyfile`，核对 `PROD_DOMAIN`、`STAGING_DOMAIN=test.ppbaseball.cn`、`UMAMI_DOMAIN`、`ACME_EMAIL`。
  - 在 ECS 执行 `docker compose --env-file .env.infra up -d caddy`，确认自动签发 Let's Encrypt HTTPS 证书。
- [ ] **更新 GitHub Actions 构建变量**：确认仓库 Actions Variables 中 `PROD_SITE_URL=https://ppbaseball.cn`、`STAGING_SITE_URL=https://test.ppbaseball.cn`。
- [ ] **为 `test.ppbaseball.cn` 开启 mTLS 客户端证书门禁**（无需记密码/Token，家里 PC 光纤与手机 Wi-Fi/4G/5G 通用）：
  - 在 ECS `/opt/ppbaseball/mtls/` 生成私人 CA（`ca.crt` / `ca.key`，严禁提交到仓库）并签发 `pc.p12`、`phone.p12`。
  - 将 `pc.p12`、`phone.p12` 分别安装到家里 PC 和手机系统证书存储。
  - 在 `docker-compose.yml` 为 `caddy` 挂载 `/opt/ppbaseball/mtls/ca.crt:/etc/caddy/mtls/ca.crt:ro`，取消 `deploy/Caddyfile` 中 `{$STAGING_DOMAIN}` 的 `tls { client_auth ... }` 注释并重建 Caddy 容器。
  - 验收：装了证书的 PC 浏览器与手机默认浏览器（Safari/Chrome）免密打开 `https://test.ppbaseball.cn`，未装证书的设备无法握手访问；主站 `https://ppbaseball.cn` 不受影响。
