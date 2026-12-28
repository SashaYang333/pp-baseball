"use client";

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { trackUmamiEvent } from "@/lib/analytics/umami";

const CONTACT_EMAIL = "feedback.ppbaseball@gmail.com";

export function ContactEmailCard() {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = CONTACT_EMAIL;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    trackUmamiEvent("contact_email_copy");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-[#1D3557]/10 bg-white p-5 shadow-[0_1px_2px_rgba(29,53,87,0.04)]">
      <div className="flex items-center gap-2 text-xs font-medium text-[#1D3557]/55">
        <Mail aria-hidden="true" strokeWidth={1.5} className="h-4 w-4 shrink-0" />
        <span>也可直接发邮件</span>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <span
          translate="no"
          className="min-w-0 break-all font-mono text-sm font-medium text-[#1D3557] select-all"
        >
          {CONTACT_EMAIL}
        </span>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "已复制邮箱地址" : "复制邮箱地址"}
          className="inline-flex h-9 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg border border-[#1D3557]/12 bg-[#FAF8F5] px-3.5 text-sm font-medium text-[#1D3557] transition-[border-color,background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/24 hover:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none active:scale-[0.98]"
        >
          {copied ? (
            <>
              <Check
                aria-hidden="true"
                strokeWidth={1.5}
                className="h-4 w-4 text-emerald-600"
              />
              <span className="text-emerald-700">已复制</span>
            </>
          ) : (
            <>
              <Copy
                aria-hidden="true"
                strokeWidth={1.5}
                className="h-4 w-4 text-[#1D3557]/60"
              />
              <span>复制</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
