import type { Metadata } from "next";
import { GlossaryOverview } from "@/components/glossary/GlossaryOverview";
import { getGlossaryPayload } from "@/lib/glossary/service";

export const metadata: Metadata = {
  title: "专业术语词典",
  description:
    "看懂棒球比赛必备的中文术语词典：覆盖赛制场地、投球判罚、打击、防守、跑垒与转播面板图解，搭配白话解释与 3D 球场演示。",
};

export default async function GlossaryPage() {
  const payload = await getGlossaryPayload();
  return <GlossaryOverview terms={payload.terms} overview={payload.overview} />;
}
