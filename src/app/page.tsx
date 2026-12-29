import { HeroSwingIntro } from "@/components/home/HeroSwingIntro";
import { HomeModuleNarrative } from "@/components/home/HomeModuleNarrative";
import { HomeScrollReveal } from "@/components/home/HomeScrollReveal";
import { HomeStickyNav } from "@/components/home/HomeStickyNav";
import { HOME_CONTENT_SECTION_ID, MODULE_CARDS } from "@/config";

export default function HomePage() {
  return (
    <div className="bg-white text-[#1D3557]">
      <HomeStickyNav />

      {/* 1. Fullscreen Light-Cream (#FAF8F5) 3D Home-Run Swing -> Logo Reveal */}
      <HeroSwingIntro />

      {/* 2. Welcome to PP Baseball (generous top breathing room + cream -> white transition) */}
      <section
        id={HOME_CONTENT_SECTION_ID}
        style={{
          background:
            "linear-gradient(to bottom, #FAF8F5 0%, #FFFFFF 36%, #FFFFFF 100%)",
        }}
      >
        <div className="mx-auto max-w-3xl px-4 pb-20 pt-32 text-center sm:px-6 sm:pb-24 sm:pt-44">
          <HomeScrollReveal>
            <h2 className="text-3xl font-black leading-tight tracking-tight text-[#1D3557] sm:text-4xl">
              欢迎来到 PP 棒球
            </h2>
          </HomeScrollReveal>
          <div className="mx-auto mt-7 max-w-2xl space-y-5 text-base leading-relaxed text-[#1D3557]/75 sm:text-lg sm:leading-8">
            <HomeScrollReveal delay={0.1}>
              <p>
                棒球是一项很酷的运动，但「规则」是它最大的门槛。
              </p>
            </HomeScrollReveal>
            <HomeScrollReveal delay={0.18}>
              <p>
                在这里，你不用啃厚厚的规则书，而是转一转 3D
                球场沙盘，顺手玩两把小游戏，玩着玩着，就看懂棒球了。
              </p>
            </HomeScrollReveal>
          </div>
        </div>
      </section>

      {/* 3. Modules Showcase (2 live 7:5 3D dioramas + 1 compact upcoming row with 3D mound raking) */}
      <HomeModuleNarrative modules={MODULE_CARDS} />

      {/* 4. Why PP Baseball (symmetric white -> light cream #FAF8F5 bookend) */}
      <section
        style={{
          background:
            "linear-gradient(to bottom, #FFFFFF 0%, #FAF8F5 36%, #FAF8F5 100%)",
        }}
      >
        <div className="mx-auto max-w-3xl px-4 pb-20 pt-14 text-center sm:px-6 sm:pb-28 sm:pt-20">
          <HomeScrollReveal>
            <h2 className="text-2xl font-black tracking-tight text-[#1D3557] sm:text-3xl">
              为什么做 PP 棒球
            </h2>
          </HomeScrollReveal>
          <div className="mx-auto mt-8 max-w-2xl space-y-5 text-base leading-relaxed text-[#1D3557]/75 sm:text-lg sm:leading-8">
            <HomeScrollReveal delay={0.1}>
              <p>
                棒球是一项很棒的运动，它既有团队合作的默契，也有英雄主义的高光，并且无论高矮胖瘦，球场上总有一个属于你的位置。
              </p>
            </HomeScrollReveal>
            <HomeScrollReveal delay={0.2}>
              <p>
                而在中国，棒球的普及度还很低，我们希望用这样一个轻松好玩的小站，帮更多人跨过“看不懂规则”的第一道门槛，为中国棒球的推广，尽一点绵薄之力。
              </p>
            </HomeScrollReveal>
          </div>
          <HomeScrollReveal delay={0.28} y={14}>
            <p className="mx-auto mt-10 max-w-2xl text-xs leading-relaxed text-[#1D3557]/55 sm:text-sm">
              最后，特别感谢视频{" "}
              <a
                href="https://www.bilibili.com/video/BV1ub41187Tg/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#1D3557]/75 underline decoration-[#1D3557]/25 underline-offset-4 transition-colors hover:text-[#C81E1E] hover:decoration-[#C81E1E]/50"
              >
                【恍然大悟，原来棒球规则这么简单！】
              </a>
              ，做这个小站的最初灵感正是来源于它。
            </p>
          </HomeScrollReveal>
        </div>
      </section>
    </div>
  );
}
