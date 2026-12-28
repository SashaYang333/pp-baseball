"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          backgroundColor: "#FAF8F5",
          color: "#1D3557",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
        }}
      >
        <title>系统遇到意外错误 - PP棒球</title>
        <main
          style={{
            width: "100%",
            maxWidth: "460px",
            borderRadius: "16px",
            border: "1px solid rgba(29, 53, 87, 0.12)",
            backgroundColor: "#FFFFFF",
            padding: "32px 28px",
            boxShadow: "0 16px 40px -16px rgba(29, 53, 87, 0.16)",
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: "12px",
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: "#C81E1E",
            }}
          >
            SYSTEM ERROR
          </p>
          <h1
            style={{
              margin: "10px 0 0",
              fontSize: "22px",
              fontWeight: 700,
              lineHeight: 1.3,
              color: "#1D3557",
            }}
          >
            页面加载遇到意外错误
          </h1>
          <p
            style={{
              margin: "12px 0 0",
              fontSize: "14px",
              lineHeight: 1.65,
              color: "rgba(29, 53, 87, 0.72)",
            }}
          >
            抱歉，当前页面发生了未预期的异常。你可以尝试重新加载，或返回首页继续浏览。
          </p>
          {digest && (
            <p
              style={{
                margin: "12px 0 0",
                fontSize: "12px",
                fontFamily: "monospace",
                color: "rgba(29, 53, 87, 0.5)",
              }}
            >
              错误编号：{digest}
            </p>
          )}
          <div
            style={{
              marginTop: "24px",
              display: "flex",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <button
              type="button"
              onClick={() => retry()}
              style={{
                height: "40px",
                padding: "0 18px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "#C81E1E",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              重新加载
            </button>
            <Link
              href="/"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                height: "40px",
                padding: "0 18px",
                borderRadius: "10px",
                border: "1px solid rgba(29, 53, 87, 0.16)",
                backgroundColor: "#FAF8F5",
                color: "#1D3557",
                fontSize: "14px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              返回首页
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
