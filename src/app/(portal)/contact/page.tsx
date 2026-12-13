import type { Metadata } from "next";
import { Bug, BookOpenCheck, MessageSquareWarning, Sparkles } from "lucide-react";
import { ContactEmailCard } from "@/components/contact/ContactEmailCard";

export const metadata: Metadata = {
  title: "联系我们",
  description: "遇到 Bug、规则纠错、想吐槽或有任何建议，欢迎联系 PP 棒球。",
};

const FEEDBACK_TOPICS = [
  {
    icon: Bug,
    title: "遇到 Bug",
    desc: "3D 沙盘卡顿、小游戏异常或页面显示错位",
  },
  {
    icon: BookOpenCheck,
    title: "规则纠错",
    desc: "发现规则讲解不够严谨、术语或判罚描述有误",
  },
  {
    icon: MessageSquareWarning,
    title: "想吐槽的点",
    desc: "哪里没看懂、操作不顺手、或者觉得还可以更好玩",
  },
  {
    icon: Sparkles,
    title: "建议与交流",
    desc: "想看的新规则场景、小游戏点子或棒球交流合作",
  },
] as const;

export default function ContactPage() {
  return (
    <div className="flex min-h-[calc(100dvh-4rem)] flex-col justify-center bg-white text-[#1D3557]">
      <section className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-3xl font-black tracking-tight text-[#1D3557] sm:text-4xl">
          有话想说？随时来信
        </h1>

        <p className="mt-4 text-base leading-relaxed text-[#1D3557]/72 sm:text-lg sm:leading-8">
          PP 棒球还在持续打磨中。无论是刚入门的新朋友，还是资深球迷，使用中遇到任何问题或想法都欢迎来信。若涉及页面异常或规则细节，附上截图或对应页面能帮我们更快定位。
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-3.5">
          {FEEDBACK_TOPICS.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="rounded-xl border border-[#1D3557]/10 bg-white p-3.5 transition-colors hover:border-[#1D3557]/20 sm:p-4"
            >
              <div className="flex items-center gap-2 sm:gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FAF8F5] text-[#C81E1E] sm:h-8 sm:w-8">
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <h2 className="text-[13px] font-bold text-[#1D3557] sm:text-sm">{title}</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#1D3557]/65 sm:text-[13px]">
                {desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <ContactEmailCard />
        </div>
      </section>
    </div>
  );
}
