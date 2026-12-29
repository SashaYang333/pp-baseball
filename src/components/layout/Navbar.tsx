"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import {
  HOME_CONTENT_HREF,
  HOME_CONTENT_SECTION_ID,
  NAV_ITEMS,
  SITE_CONFIG,
  isImmersivePortalRoute,
} from "@/config";
import { cn } from "@/lib/utils";

const APPLE_EASE = [0.32, 0.72, 0, 1] as const;

function isNavItemActive(pathname: string | null, href: string) {
  return Boolean(pathname?.startsWith(href));
}

export function SiteTopbarContent() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6">
        <Link
          href={HOME_CONTENT_HREF}
          className="flex shrink-0 items-center"
          onClick={(e) => {
            setMobileOpen(false);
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
            alt={`${SITE_CONFIG.englishName} · ${SITE_CONFIG.name}`}
            width={1040}
            height={408}
            priority
            unoptimized
            className="h-10 w-auto sm:h-12"
          />
        </Link>

        <nav className="hidden items-center gap-1.5 md:flex lg:gap-2" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const active = isNavItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5",
                  active
                    ? "bg-[#C81E1E] text-white"
                    : "text-[#1D3557]/80 hover:bg-[#FAF8F5] hover:text-[#C81E1E]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          className="relative inline-flex h-8 w-8 items-center justify-end text-[#1D3557] md:hidden"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "关闭导航菜单" : "打开导航菜单"}
        >
          <span className="relative block h-4 w-[18px]" aria-hidden="true">
            <span
              className={cn(
                "absolute left-0 top-1/2 -mt-[0.875px] block h-[1.75px] w-[18px] rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                mobileOpen ? "translate-y-0 rotate-45" : "-translate-y-[3.75px] rotate-0"
              )}
            />
            <span
              className={cn(
                "absolute left-0 top-1/2 -mt-[0.875px] block h-[1.75px] w-[18px] rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
                mobileOpen ? "translate-y-0 -rotate-45" : "translate-y-[3.75px] rotate-0"
              )}
            />
          </span>
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              key="mobile-nav-backdrop"
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: APPLE_EASE }}
              className="absolute inset-x-0 top-full z-40 h-[100lvh] bg-slate-900/20 backdrop-blur-[2px] md:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.nav
              key="mobile-nav-panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.32, ease: APPLE_EASE }}
              className="absolute inset-x-0 top-full z-50 overflow-hidden border-b border-[#1D3557]/10 bg-white/98 shadow-[0_12px_32px_rgba(15,23,42,0.12)] backdrop-blur-xl md:hidden"
              aria-label="移动端导航"
            >
              <div className="flex flex-col pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:px-6">
                {NAV_ITEMS.map((item, idx) => {
                  const active = isNavItemActive(pathname, item.href);
                  return (
                    <motion.div
                      key={item.href}
                      initial={{ opacity: 0, y: -6 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: {
                          duration: 0.24,
                          delay: 0.04 + idx * 0.035,
                          ease: APPLE_EASE,
                        },
                      }}
                      exit={{
                        opacity: 0,
                        y: -4,
                        transition: { duration: 0.14, ease: APPLE_EASE },
                      }}
                      className="border-b border-[#1D3557]/8 last:border-b-0"
                    >
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "block py-3 text-sm font-semibold",
                          active ? "text-[#C81E1E]" : "text-[#1D3557]/85"
                        )}
                      >
                        {item.label}
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const isImmersivePage = isImmersivePortalRoute(pathname);

  return (
    <header
      data-site-topbar="true"
      className={cn(
        "z-50 border-b-2 border-[#C81E1E] bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-md transition-colors",
        isImmersivePage ? "fixed inset-x-0 top-0" : "sticky top-0"
      )}
    >
      <SiteTopbarContent />
    </header>
  );
}
