"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { ModuleCardConfig } from "@/config";
import { assetPath } from "@/lib/assetPath";

interface HomeModuleNarrativeProps {
  modules: ModuleCardConfig[];
}

/**
 * Editorial 7:5 alternating showcase for live modules with staggered scroll-reveal
 * pop-in animations, followed by a single compact row pairing a 3D mound-raking
 * diorama with the two understated upcoming modules.
 */
export function HomeModuleNarrative({ modules }: HomeModuleNarrativeProps) {
  const liveModules = modules.filter((m) => m.status === "available");
  const upcomingModules = modules.filter((m) => m.status === "coming_soon");

  return (
    <section className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-10">
      {/* Live Modules: 7:5 visual-first alternating showcases */}
      <div className="space-y-20 sm:space-y-28">
        {liveModules.map((mod, idx) => {
          const reversed = idx % 2 === 1;
          const ctaContent = (
            <span className="inline-flex items-center gap-2 text-sm font-bold text-[#C81E1E]">
              <span>{mod.ctaLabel ?? "进去看看"}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1.5" />
            </span>
          );

          return (
            <article key={mod.id}>
              <Link href={mod.href} className="group block focus:outline-none">
                <div className="grid items-center gap-5 sm:gap-6 md:grid-cols-12 md:gap-12 lg:gap-16">
                  {/* 3D Diorama Visual Column (mobile: 3rd after title+desc; desktop: 7 cols alternating) */}
                  <motion.div
                    initial={{ opacity: 0, y: 28, scale: 0.96 }}
                    whileInView={{ opacity: 1, y: 0, scale: 1 }}
                    viewport={{ once: true, amount: 0.22 }}
                    transition={{
                      type: "spring",
                      stiffness: 170,
                      damping: 22,
                      mass: 0.85,
                    }}
                    className={`order-2 md:col-span-7 ${reversed ? "md:order-2" : "md:order-1"}`}
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#1D3557]/10 bg-[#FAF8F5] shadow-[0_18px_45px_-22px_rgba(29,53,87,0.22)] transition-all duration-500 group-hover:border-[#1D3557]/20 group-hover:shadow-[0_26px_58px_-22px_rgba(29,53,87,0.3)]">
                      <Image
                        src={assetPath(mod.image)}
                        alt={mod.title}
                        width={800}
                        height={500}
                        unoptimized
                        loading="lazy"
                        className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                      />
                    </div>
                  </motion.div>

                  {/* Copy Column (mobile: 1st title+desc; desktop: 5 cols title -> desc -> CTA) */}
                  <div className={`order-1 md:col-span-5 ${reversed ? "md:order-1" : "md:order-2"}`}>
                    <motion.h3
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ duration: 0.48, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                      className="text-2xl font-black tracking-tight text-[#1D3557] transition-colors duration-200 group-hover:text-[#C81E1E] sm:text-[28px] sm:leading-snug"
                    >
                      {mod.title}
                    </motion.h3>

                    <motion.p
                      initial={{ opacity: 0, y: 16 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ duration: 0.48, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                      className="mt-4 text-[15px] leading-relaxed text-[#1D3557]/72 sm:text-base sm:leading-7"
                    >
                      {mod.description}
                    </motion.p>

                    <motion.div
                      initial={{ opacity: 0, y: 14 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.3 }}
                      transition={{ duration: 0.45, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      className="mt-7 hidden md:block"
                    >
                      {ctaContent}
                    </motion.div>
                  </div>

                  {/* Mobile-only CTA below image: title -> desc -> img -> click */}
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.42, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                    className="order-3 md:hidden"
                  >
                    {ctaContent}
                  </motion.div>
                </div>
              </Link>
            </article>
          );
        })}
      </div>

      {/* Upcoming Modules: left "敬请期待" + 2 gray cards, right 3D mound-raking illustration */}
      {upcomingModules.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="mt-20 grid items-center gap-8 sm:mt-24 md:grid-cols-12 md:gap-12 lg:gap-16"
        >
          {/* Left: "敬请期待" title + two understated gray cards */}
          <div className="md:col-span-5">
            <h3 className="text-lg font-bold tracking-tight text-[#1D3557]/55 sm:text-xl">
              敬请期待
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 md:grid-cols-1">
              {upcomingModules.map((mod, idx) => (
                <motion.div
                  key={mod.id}
                  aria-disabled="true"
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.08 + idx * 0.08,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="flex flex-col rounded-xl border border-[#1D3557]/8 bg-[#F4F4F5]/75 px-3.5 py-3.5 sm:px-5 sm:py-4"
                >
                  <h4 className="text-sm font-bold text-[#1D3557]/60 sm:text-base">
                    {mod.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#1D3557]/48 sm:text-[13px] sm:leading-6">
                    {mod.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Right: 3D Mound Grading Diorama (same 7-col 16:10 size as live modules) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ type: "spring", stiffness: 180, damping: 20, delay: 0.1 }}
            className="w-full overflow-hidden rounded-2xl border border-[#1D3557]/10 bg-[#FAF8F5] shadow-[0_18px_45px_-22px_rgba(29,53,87,0.22)] md:col-span-7"
          >
            <Image
              src={assetPath("/images/home/module-upcoming-mound.png")}
              alt="球场整备中"
              width={800}
              height={550}
              unoptimized
              loading="lazy"
              className="aspect-[16/10] h-full w-full object-cover object-center"
            />
          </motion.div>
        </motion.div>
      )}
    </section>
  );
}
