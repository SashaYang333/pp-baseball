"use client";

import { useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, RotateCcw } from "lucide-react";
import {
  HOME_CONTENT_HREF,
  SITE_CONFIG,
  isImmersivePortalRoute,
} from "@/config";

interface TimeoutFallbackProps {
  onRetry: () => void;
  /**
   * Show the standalone top-left brand mark when rendered outside the portal
   * layout (e.g. root `app/error.tsx`). Portal routes keep the main Navbar
   * visible above this section and pass `showHeader={false}`.
   */
  showHeader?: boolean;
}

export function TimeoutFallback({
  onRetry,
  showHeader = false,
}: TimeoutFallbackProps) {
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  const hasFixedPortalNavbar = !showHeader && isImmersivePortalRoute(pathname);

  const handleRetry = () => {
    startTransition(() => {
      onRetry();
    });
  };

  return (
    <section
      data-error-page="true"
      className={
        showHeader
          ? "flex min-h-dvh w-full flex-col bg-[#FAF8F5] text-[#1D3557]"
          : `flex min-h-[calc(100svh-var(--site-topbar-offset,0px))] w-full flex-col bg-[#FAF8F5] text-[#1D3557] ${
              hasFixedPortalNavbar ? "pt-[var(--site-topbar-offset)]" : ""
            }`
      }
    >
      {showHeader ? (
        <header className="mx-auto flex w-full max-w-5xl shrink-0 items-center pt-[max(1.5rem,env(safe-area-inset-top))] pb-2 pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] sm:px-10 sm:pt-8">
          <Link
            href={HOME_CONTENT_HREF}
            className="inline-flex items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3557]/30 focus-visible:ring-offset-4 focus-visible:ring-offset-[#FAF8F5]"
            aria-label={`返回${SITE_CONFIG.name}首页`}
          >
            <Image
              src="/images/pp-baseball-logo-bold.svg"
              alt={SITE_CONFIG.englishName}
              width={1040}
              height={408}
              priority
              unoptimized
              className="h-8 w-auto sm:h-10"
            />
          </Link>
        </header>
      ) : null}

      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center py-12 pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] sm:px-10 sm:py-16">
        <div className="not-found-enter grid w-full grid-cols-1 items-center gap-10 md:grid-cols-12 md:gap-12">
          <div className="flex flex-col items-start md:col-span-6">
            <h1 className="text-3xl font-semibold leading-[1.25] tracking-[-0.02em] text-[#1D3557] text-balance sm:text-[38px]">
              比赛先暂停一下
            </h1>

            <p className="mt-4 max-w-md text-sm leading-[1.7] text-[#1D3557]/68 [line-break:strict] sm:text-[15px]">
              这片场地正在整理中，请稍后再试，或者先去其他页面逛逛。
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRetry}
                disabled={isPending}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-5 text-sm font-medium text-white transition-[background-color,transform,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#991B1B] active:scale-[0.98] disabled:cursor-wait disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F5]"
              >
                <RotateCcw
                  className={`h-4 w-4 shrink-0 ${isPending ? "animate-spin" : ""}`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                <span>{isPending ? "正在重试…" : "再试一次"}</span>
              </button>

              <Link
                href={HOME_CONTENT_HREF}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#1D3557]/16 bg-white/75 px-5 text-sm font-medium text-[#1D3557] transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/30 hover:bg-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D3557]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F5]"
              >
                <ArrowLeft
                  className="h-4 w-4 shrink-0"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>返回首页</span>
              </Link>
            </div>
          </div>

          <div className="flex justify-center md:col-span-6 md:justify-end">
            <div className="relative aspect-[16/10] w-full max-w-[460px] overflow-hidden rounded-2xl border border-[#1D3557]/10 bg-[#F3F6FA] shadow-[0_18px_45px_-22px_rgba(29,53,87,0.22)]">
              <Image
                src="/images/home/module-upcoming-mound.png"
                alt="场地正在施工整理中"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 460px"
                className="object-cover object-center"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
