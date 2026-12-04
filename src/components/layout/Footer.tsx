import Link from "next/link";
import { NAV_ITEMS, SITE_CONFIG } from "@/config";

export function Footer() {
  return (
    <footer className="border-t-2 border-[#1D3557]/15 bg-[#FAF8F5]">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#C81E1E] text-xs font-black text-white">
            PP
          </span>
          <div>
            <p className="font-bold text-[#1D3557]">
              {SITE_CONFIG.name} ·{" "}
              <span className="font-mono text-xs uppercase tracking-wider text-[#C81E1E]">
                {SITE_CONFIG.englishName}
              </span>
            </p>
            <p className="mt-0.5 text-xs">
              面向中国零基础新人与初级爱好者的棒球规则启蒙站
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-[#1D3557]/80 transition-colors hover:text-[#C81E1E]"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </div>
    </footer>
  );
}
