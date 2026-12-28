"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Home, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[SegmentError]", error);
  }, [error]);

  const digest =
    error instanceof Error && "digest" in error && typeof error.digest === "string"
      ? error.digest
      : null;

  return (
    <div className="flex min-h-[calc(100svh-var(--site-topbar-offset,0px))] w-full items-center justify-center bg-[#FAF8F5] px-4 py-16 text-[#1D3557]">
      <div className="w-full max-w-md rounded-2xl border border-[#1D3557]/12 bg-white p-7 shadow-sm sm:p-8">
        <p className="font-mono text-xs font-semibold tracking-wider text-[#C81E1E] uppercase">
          出界了 · ERROR
        </p>
        <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#1D3557]">
          页面渲染遇到问题
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#1D3557]/72">
          当前内容加载时出现异常。你可以点击重试恢复该页面，或先返回首页看看其他栏目。
        </p>
        {digest && (
          <p className="mt-3 font-mono text-xs text-[#1D3557]/45">错误编号：{digest}</p>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#C81E1E] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#991B1B] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/40 focus-visible:outline-none"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
            <span>再试一次</span>
          </button>
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#1D3557]/15 bg-[#FAF8F5] px-4 text-sm font-semibold text-[#1D3557] transition-colors duration-150 hover:border-[#1D3557]/30 hover:bg-white focus-visible:ring-2 focus-visible:ring-[#1D3557]/25 focus-visible:outline-none"
          >
            <Home className="h-4 w-4" strokeWidth={1.75} />
            <span>返回首页</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
