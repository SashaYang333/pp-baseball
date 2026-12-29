"use client";

import { useEffect } from "react";
import Link from "next/link";
import { HOME_CONTENT_HREF } from "@/config";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      console.error("[GlobalError]", error);
    }
  }, [error]);

  return (
    <html lang="zh-CN">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FAF8F5",
          color: "#1D3557",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
        }}
      >
        <title>比赛先暂停一下 - PP棒球</title>

        <header
          style={{
            width: "100%",
            maxWidth: "1024px",
            margin: "0 auto",
            padding: "28px 24px 8px",
            boxSizing: "border-box",
          }}
        >
          <Link
            href={HOME_CONTENT_HREF}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "10px",
              color: "#1D3557",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "15px",
              letterSpacing: "0.02em",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-block",
                width: "10px",
                height: "10px",
                borderRadius: "9999px",
                backgroundColor: "#C81E1E",
              }}
            />
            <span>PP棒球</span>
          </Link>
        </header>

        <main
          style={{
            flex: 1,
            width: "100%",
            maxWidth: "1024px",
            margin: "0 auto",
            padding: "40px 24px 64px",
            boxSizing: "border-box",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "40px",
          }}
        >
          <div style={{ flex: "1 1 320px", maxWidth: "440px" }}>
            <h1
              style={{
                margin: 0,
                fontSize: "34px",
                fontWeight: 600,
                lineHeight: 1.25,
                letterSpacing: "-0.02em",
                color: "#1D3557",
              }}
            >
              比赛先暂停一下
            </h1>

            <p
              style={{
                margin: "16px 0 0",
                fontSize: "15px",
                lineHeight: 1.7,
                color: "rgba(29, 53, 87, 0.68)",
              }}
            >
              这片场地正在整理中，请稍后再试，或者先去其他页面逛逛。
            </p>

            <div
              style={{
                marginTop: "32px",
                display: "flex",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <button
                type="button"
                onClick={() => retry()}
                style={{
                  height: "44px",
                  padding: "0 20px",
                  borderRadius: "8px",
                  border: "none",
                  backgroundColor: "#C81E1E",
                  color: "#FFFFFF",
                  fontSize: "14px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                再试一次
              </button>
              <Link
                href={HOME_CONTENT_HREF}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: "44px",
                  padding: "0 20px",
                  borderRadius: "8px",
                  border: "1px solid rgba(29, 53, 87, 0.16)",
                  backgroundColor: "rgba(255, 255, 255, 0.75)",
                  color: "#1D3557",
                  fontSize: "14px",
                  fontWeight: 500,
                  textDecoration: "none",
                }}
              >
                返回首页
              </Link>
            </div>
          </div>

          <div
            style={{
              flex: "1 1 320px",
              maxWidth: "460px",
              aspectRatio: "16 / 10",
              borderRadius: "16px",
              overflow: "hidden",
              border: "1px solid rgba(29, 53, 87, 0.1)",
              backgroundColor: "#F3F6FA",
              boxShadow: "0 18px 45px -22px rgba(29, 53, 87, 0.22)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/home/module-upcoming-mound.png"
              alt="场地正在施工整理中"
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center",
              }}
            />
          </div>
        </main>
      </body>
    </html>
  );
}
