import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FoulBallIllustration } from "@/components/common/FoulBallIllustration";
import { HOME_CONTENT_HREF, SITE_CONFIG } from "@/config";

export const metadata: Metadata = {
  title: "404 · 这球飞出界外啦",
  description: "这个页面不存在，或已移至别处。",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <section
      data-not-found-page="true"
      className="fixed inset-0 z-50 flex h-dvh w-full flex-col overflow-hidden bg-[#FAF8F5] text-[#1D3557]"
    >
      {/* Quiet brand mark in the top-left corner */}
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

      {/* Main full-viewport stage */}
      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center pb-[max(2rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))] sm:px-10 sm:pb-12">
        <div className="not-found-enter grid w-full grid-cols-1 items-center gap-8 md:grid-cols-12 md:gap-12">
          <div className="flex flex-col items-start md:col-span-6">
            <h1 className="flex flex-col items-start">
              <span className="text-[72px] font-semibold leading-none tracking-[-0.04em] tabular-nums text-[#1D3557] sm:text-[96px]">
                404
              </span>
              <span className="mt-4 text-2xl font-semibold leading-[1.3] tracking-[-0.01em] text-[#1D3557] text-balance sm:text-[32px]">
                这球飞出界外啦
              </span>
            </h1>

            <p className="mt-3 text-sm leading-[1.65] text-[#1D3557]/68 [line-break:strict] sm:text-[15px]">
              这个页面不存在，或已移至别处。
            </p>

            <div className="mt-8">
              <Link
                href={HOME_CONTENT_HREF}
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#C81E1E] px-5 text-sm font-medium text-white transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#991B1B] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C81E1E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF8F5]"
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

          <div className="flex justify-center md:col-span-6 md:justify-end [@media(max-height:540px)]:hidden">
            <FoulBallIllustration className="h-auto w-full max-w-[280px] sm:max-w-[340px] md:max-w-[420px]" />
          </div>
        </div>
      </div>
    </section>
  );
}
