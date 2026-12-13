"use client";

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";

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
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-2xl border border-[#1D3557]/12 bg-[#FAF8F5] p-5 sm:p-6">
      <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#1D3557]/55 uppercase">
        <Mail className="h-3.5 w-3.5 text-[#C81E1E]" />
        <span>反馈邮箱</span>
      </div>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="font-mono text-base font-semibold tracking-tight text-[#1D3557] select-all sm:text-lg">
          {CONTACT_EMAIL}
        </span>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? "已复制邮箱地址" : "复制邮箱地址"}
          className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#1D3557]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#1D3557] shadow-xs transition-all hover:border-[#C81E1E]/40 hover:text-[#C81E1E] active:scale-[0.98]"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span className="text-emerald-700">已复制</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>复制邮箱</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
