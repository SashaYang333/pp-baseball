"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HOME_CONTENT_HREF,
  HOME_CONTENT_SECTION_ID,
  NAV_ITEMS,
  SITE_CONFIG,
} from "@/config";

export function Footer() {
  const pathname = usePathname();

  return (
    <footer
      data-site-footer="true"
      className="border-t border-[#1D3557]/10 bg-[#FAF8F5] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex max-w-6xl flex-row items-center justify-between gap-4 py-8 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] text-sm text-muted-foreground sm:px-6">
        <div className="flex flex-col items-start gap-2">
          <Link
            href={HOME_CONTENT_HREF}
            className="inline-flex items-center"
            onClick={(e) => {
              if (pathname === "/") {
                e.preventDefault();
                document
                  .getElementById(HOME_CONTENT_SECTION_ID)
                  ?.scrollIntoView({ behavior: "smooth" });
              }
            }}
          >
            <Image
              src="/images/pp-baseball-logo-bold.svg"
              alt={SITE_CONFIG.englishName}
              width={1040}
              height={408}
              unoptimized
              className="h-10 w-auto sm:h-11"
            />
          </Link>
          <p className="text-xs tracking-[0.12em] text-[#1D3557]/60">
            {SITE_CONFIG.slogan}
          </p>
        </div>
        <nav
          aria-label="页脚导航"
          className="flex shrink-0 flex-row items-start gap-3.5 text-[13px] font-medium sm:items-center sm:gap-6"
        >
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[#1D3557]/75 transition-colors hover:text-[#C81E1E] [writing-mode:vertical-rl] tracking-[0.1em] sm:[writing-mode:horizontal-tb] sm:tracking-normal"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
