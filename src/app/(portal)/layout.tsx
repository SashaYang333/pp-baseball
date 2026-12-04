import type { ReactNode } from "react";
import { Navbar } from "@/components/layout/Navbar";

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Navbar />
      {children}
    </>
  );
}
