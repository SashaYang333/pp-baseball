import type { Metadata } from "next";
import { ContactEmailCard } from "@/components/contact/ContactEmailCard";
import { ContactFeedbackSection } from "@/components/contact/ContactFeedbackSection";

export const metadata: Metadata = {
  title: "联系我们",
  description: "向 PP 棒球提交 Bug、规则纠错或功能建议，支持附带截图。",
};

export default function ContactPage() {
  return (
    <div className="flex min-h-[calc(100svh-4rem)] items-center bg-[#FAF8F5]/55 text-[#1D3557]">
      <section className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="contents lg:col-span-5 lg:flex lg:flex-col lg:gap-6">
            <header className="order-1 space-y-3">
              <h1 className="text-balance text-2xl font-bold tracking-[-0.015em] text-[#1D3557] sm:text-3xl lg:text-4xl">
                有话想说？随时来信
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-[#1D3557]/70 [line-break:strict] sm:text-base sm:leading-7">
                PP棒球仍在打磨中，欢迎留下你的想法或者遇到的问题~
              </p>
            </header>

            <div className="order-3 lg:order-2">
              <ContactEmailCard />
            </div>
          </div>

          <div className="order-2 lg:col-span-7">
            <ContactFeedbackSection />
          </div>
        </div>
      </section>
    </div>
  );
}
