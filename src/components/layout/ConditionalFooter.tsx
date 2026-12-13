"use client";

import { usePathname } from "next/navigation";
import { Footer } from "./Footer";

/**
 * Renders the global site Footer everywhere except fullscreen /games and /rules routes.
 */
export function ConditionalFooter() {
  const pathname = usePathname();
  if (pathname?.startsWith("/games") || pathname?.startsWith("/rules")) {
    return null;
  }
  return <Footer />;
}
