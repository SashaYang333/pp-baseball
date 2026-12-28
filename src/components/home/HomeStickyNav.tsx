"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SiteTopbarContent } from "@/components/layout/Navbar";

/**
 * Minimal sticky Topbar on the homepage.
 * Hidden during the fullscreen hero intro, then fades in smoothly once scrolled into content.
 * Shares the exact same responsive UI (desktop nav + mobile drawer) as Navbar.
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
          className="fixed inset-x-0 top-0 z-50 border-b-2 border-[#C81E1E] bg-white/90 pt-[env(safe-area-inset-top)] backdrop-blur-md"
        >
          <SiteTopbarContent />
        </motion.header>
      )}
    </AnimatePresence>
  );
}
