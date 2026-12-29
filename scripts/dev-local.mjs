import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import dotenv from "dotenv";

const ROOT_DIR = process.cwd();

function loadLocalConfigEnv() {
  const fileEnv = {};
  // Load .env first, then let .env.local override it (matching Next.js convention)
  for (const envFile of [".env", ".env.local"]) {
    const fullPath = path.resolve(ROOT_DIR, envFile);
    if (fs.existsSync(fullPath)) {
      Object.assign(fileEnv, dotenv.parse(fs.readFileSync(fullPath, "utf8")));
    }
  }
  // Existing process.env always takes precedence without polluting process.env for child processes
  const merged = { ...fileEnv };
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return merged;
}

function isValidPort(port) {
  return Number.isInteger(port) && port > 0 && port <= 65535;
}

function log(message) {
  console.log(`\x1b[36m[dev:local]\x1b[0m ${message}`);
}

function warn(message) {
  console.warn(`\x1b[33m[dev:local]\x1b[0m ${message}`);
}

function errorLog(message) {
  console.error(`\x1b[31m[dev:local]\x1b[0m ${message}`);
}

function parsePortFromDatabaseUrl(dbUrl) {
  if (!dbUrl) return null;
  try {
    const parsed = new URL(dbUrl);
    if (parsed.port) {
      const port = Number(parsed.port);
      if (Number.isInteger(port) && port > 0 && port <= 65535) {
        return port;
      }
    }
  } catch {
    // Ignore malformed URLs; Prisma will report details if needed
  }
  return null;
}

function isTcpPortOpen(host, port, timeoutMs = 400) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    let settled = false;

    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function waitForPortOrExit(host, port, sshChild, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (sshChild.exitCode !== null || sshChild.signalCode !== null) {
      return {
        ready: false,
        exited: true,
        exitCode: sshChild.exitCode,
        signalCode: sshChild.signalCode,
      };
    }
    if (await isTcpPortOpen(host, port)) {
      return { ready: true, exited: false, exitCode: null, signalCode: null };
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return { ready: false, exited: false, exitCode: null, signalCode: null };
}

async function main() {
  const configEnv = loadLocalConfigEnv();
  const rawHost = configEnv.SSH_TUNNEL_HOST?.trim();
  const rawUser = configEnv.SSH_TUNNEL_USER?.trim();
  const sshPort = Number(configEnv.SSH_TUNNEL_PORT?.trim() || "22");
  const sshKey = configEnv.SSH_TUNNEL_KEY?.trim();
  const remoteHost = configEnv.SSH_TUNNEL_REMOTE_HOST?.trim() || "127.0.0.1";
  const remotePort = Number(configEnv.SSH_TUNNEL_REMOTE_PORT?.trim() || "5432");

  // Prefer CLOUD_DATABASE_URL when set so .env.local's default DATABASE_URL can stay untouched
  const cloudDatabaseUrl = configEnv.CLOUD_DATABASE_URL?.trim();
  const effectiveDatabaseUrl = cloudDatabaseUrl || configEnv.DATABASE_URL?.trim() || "";

  const explicitLocalPort = configEnv.SSH_TUNNEL_LOCAL_PORT?.trim();
  const localPort = explicitLocalPort
    ? Number(explicitLocalPort)
    : parsePortFromDatabaseUrl(effectiveDatabaseUrl) ?? 15432;

  if (!rawHost) {
    errorLog("未配置 SSH_TUNNEL_HOST，无法建立云端数据库 SSH 隧道。");
    console.log("");
    console.log("请在 .env.local 中补充以下配置后重新运行 pnpm dev:local：");
    console.log("  SSH_TUNNEL_HOST=你的ECS公网IP");
    console.log("  SSH_TUNNEL_USER=root");
    console.log("  SSH_TUNNEL_PORT=22");
    console.log("  SSH_TUNNEL_LOCAL_PORT=15432");
    console.log(
      '  CLOUD_DATABASE_URL="postgresql://pp_staging:你的staging密码@127.0.0.1:15432/pp_baseball_staging?schema=public"'
    );
    console.log("");
    console.log("（可选）如使用指定私钥文件，可额外配置：SSH_TUNNEL_KEY=C:/Users/你的用户名/.ssh/id_ed25519");
    process.exit(1);
  }

  if (!isValidPort(sshPort)) {
    errorLog(`无效的 SSH 端口（SSH_TUNNEL_PORT）：${configEnv.SSH_TUNNEL_PORT}`);
    process.exit(1);
  }

  if (!isValidPort(remotePort)) {
    errorLog(`无效的远端目标端口（SSH_TUNNEL_REMOTE_PORT）：${configEnv.SSH_TUNNEL_REMOTE_PORT}`);
    process.exit(1);
  }

  if (!isValidPort(localPort)) {
    errorLog(`无效的本地映射端口（SSH_TUNNEL_LOCAL_PORT）：${explicitLocalPort ?? localPort}`);
    process.exit(1);
  }

  const cloudDbPort = parsePortFromDatabaseUrl(cloudDatabaseUrl);
  if (explicitLocalPort && cloudDbPort !== null && cloudDbPort !== localPort) {
    warn(
      `注意：SSH_TUNNEL_LOCAL_PORT (${localPort}) 与 CLOUD_DATABASE_URL 中的端口 (${cloudDbPort}) 不一致，数据库可能无法连通。`
    );
  }

  if (effectiveDatabaseUrl.includes("pp_baseball_prod")) {
    warn("注意：当前数据库连接串指向生产库 (pp_baseball_prod)，建议本地开发改连测试库 (pp_baseball_staging)。");
  }

  const target =
    rawHost.includes("@") || !rawUser ? rawHost : `${rawUser}@${rawHost}`;

  let sshChild = null;
  let nextChild = null;
  let shuttingDown = false;

  const cleanup = (exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;

    if (nextChild && nextChild.exitCode === null) {
      nextChild.kill();
    }
    if (sshChild && sshChild.exitCode === null) {
      log("正在关闭 SSH 隧道...");
      sshChild.kill();
    }
    process.exit(exitCode);
  };

  process.on("SIGINT", () => cleanup(0));
  process.on("SIGTERM", () => cleanup(0));

  const alreadyListening = await isTcpPortOpen("127.0.0.1", localPort);
  if (alreadyListening) {
    log(`检测到 127.0.0.1:${localPort} 已有隧道/服务在监听，直接复用。`);
  } else {
    const sshArgs = [
      "-N",
      "-o",
      "ExitOnForwardFailure=yes",
      "-o",
      "ServerAliveInterval=30",
      "-o",
      "ServerAliveCountMax=3",
      "-p",
      String(sshPort),
      ...(sshKey ? ["-i", sshKey] : []),
      "-L",
      `127.0.0.1:${localPort}:${remoteHost}:${remotePort}`,
      target,
    ];

    log(
      `正在建立 SSH 隧道：127.0.0.1:${localPort} -> ${target} (${remoteHost}:${remotePort}) ...`
    );

    sshChild = spawn("ssh", sshArgs, {
      stdio: "inherit",
      windowsHide: false,
    });

    sshChild.on("error", (err) => {
      if (err && "code" in err && err.code === "ENOENT") {
        errorLog("未找到系统 ssh 命令，请确认已安装 OpenSSH Client（Windows 可在可选功能中启用）。");
      } else {
        errorLog(`启动 SSH 失败：${err.message}`);
      }
      cleanup(1);
    });

    const result = await waitForPortOrExit("127.0.0.1", localPort, sshChild);
    if (!result.ready) {
      if (result.exited) {
        const reason =
          result.signalCode !== null
            ? `signal: ${result.signalCode}`
            : `exit code: ${result.exitCode}`;
        errorLog(`SSH 隧道提前退出（${reason}），已取消启动 Next.js。`);
      } else {
        errorLog(`等待 SSH 隧道就绪超时（127.0.0.1:${localPort} 未打开），请检查网络或认证信息。`);
      }
      cleanup(1);
      return;
    }

    log(`SSH 隧道已就绪（127.0.0.1:${localPort}）`);

    sshChild.on("exit", (code) => {
      if (!shuttingDown) {
        warn(`SSH 隧道已断开（exit code: ${code ?? "unknown"}），数据库请求可能会失败。`);
      }
    });
  }

  const nextBin = path.resolve(ROOT_DIR, "node_modules/next/dist/bin/next");
  const extraArgs = process.argv.slice(2);
  const nextEnv = {
    ...process.env,
    ...(cloudDatabaseUrl ? { DATABASE_URL: cloudDatabaseUrl } : {}),
  };

  log("正在启动 Next.js 开发服务...");
  nextChild = spawn(process.execPath, [nextBin, "dev", ...extraArgs], {
    stdio: "inherit",
    env: nextEnv,
  });

  nextChild.on("error", (err) => {
    errorLog(`启动 Next.js 失败：${err.message}`);
    cleanup(1);
  });

  nextChild.on("exit", (code) => {
    cleanup(code ?? 0);
  });
}

main().catch((err) => {
  errorLog(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
