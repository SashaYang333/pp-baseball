"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { NAV_ITEMS, SITE_CONFIG } from "@/config";
import { assetPath } from "@/lib/assetPath";
import { cn } from "@/lib/utils";

const ENABLE_MOBILE_DRAWER = false;

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isImmersiveRules = pathname?.startsWith("/rules");

  return (
    <header
      data-site-topbar="true"
      className={cn(
        "z-50 border-b-2 border-[#C81E1E] bg-white/90 backdrop-blur-md transition-colors",
        isImmersiveRules ? "fixed inset-x-0 top-0" : "sticky top-0"
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center"
          onClick={() => setMobileOpen(false)}
        >
          <Image
            src={assetPath("/images/pp-baseball-logo-bold.svg")}
            alt={`${SITE_CONFIG.englishName} · ${SITE_CONFIG.name}`}
            width={1040}
            height={408}
            priority
            unoptimized
            className="h-9 w-auto sm:h-12"
          />
        </Link>

        <nav
          className={cn(
            "items-center gap-1 sm:gap-2",
            ENABLE_MOBILE_DRAWER ? "hidden md:flex" : "flex"
          )}
          aria-label="主导航"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-2 py-1.5 text-xs font-semibold sm:px-3.5 sm:py-2 sm:text-sm",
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

        {ENABLE_MOBILE_DRAWER && (
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-[#1D3557] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "关闭导航菜单" : "打开导航菜单"}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        )}
      </div>

      {ENABLE_MOBILE_DRAWER && mobileOpen && (
        <nav
          className="border-t border-border bg-white px-4 py-3 md:hidden"
          aria-label="移动端导航"
        >
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "rounded-lg px-3 py-2.5 text-sm font-semibold",
                    active
                      ? "bg-[#C81E1E] text-white"
                      : "text-[#1D3557]/80 hover:bg-[#FAF8F5] hover:text-[#C81E1E]"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
