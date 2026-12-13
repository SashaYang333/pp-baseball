"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { NAV_ITEMS, SITE_CONFIG } from "@/config";
import { assetPath } from "@/lib/assetPath";

/**
 * Minimal sticky Topbar on the homepage.
 * Hidden during the fullscreen hero intro, then fades in smoothly once scrolled into content.
 */
export function HomeStickyNav() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const heroEl = document.getElementById("home-hero");
    if (!heroEl) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!entry.isIntersecting);
      },
      { threshold: 0.12 }
    );

    observer.observe(heroEl);
    return () => observer.disconnect();
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.header
          data-site-topbar="true"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-x-0 top-0 z-50 border-b-2 border-[#C81E1E] bg-white/90 backdrop-blur-md"
        >
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <Link href="/" className="flex items-center">
              <Image
                src={assetPath("/images/pp-baseball-logo-bold.svg")}
                alt={`${SITE_CONFIG.englishName} · ${SITE_CONFIG.name}`}
                width={1040}
                height={408}
                unoptimized
                className="h-9 w-auto sm:h-12"
              />
            </Link>

            <nav className="flex items-center gap-1 sm:gap-2" aria-label="主导航">
              {NAV_ITEMS.map((item) => {
                const isHome = item.href === "/";
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold sm:px-3.5 sm:py-2 sm:text-sm ${
                      isHome
                        ? "bg-[#C81E1E] text-white"
                        : "text-[#1D3557]/80 hover:bg-[#FAF8F5] hover:text-[#C81E1E]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        </motion.header>
      )}
    </AnimatePresence>
  );
}
