import type { ReactNode } from "react";
import { GlossaryShell } from "@/components/glossary/GlossaryShell";
import { getGlossaryPayload } from "@/lib/glossary/service";

export default async function GlossaryLayout({ children }: { children: ReactNode }) {
  const payload = await getGlossaryPayload();

  return (
    <div className="w-full bg-white">
      <GlossaryShell categories={payload.categories} terms={payload.terms}>
        {children}
      </GlossaryShell>
    </div>
  );
}
