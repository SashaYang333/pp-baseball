"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";

const FOOTER_ROUTES = new Set(["/", "/contact", "/quiz"]);

/**
 * Renders the global site Footer only on content routes that opt in.
 * Fullscreen workspaces (/games, /rules, /glossary, /quiz/play) and 404 pages
 * omit the footer so they stay cleanly locked to the viewport.
 */
export function ConditionalFooter() {
  const pathname = usePathname();
  if (!pathname) {
    return null;
  }

  const normalized =
    pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  if (!FOOTER_ROUTES.has(normalized)) {
    return null;
  }

  return <Footer />;
}
