import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GlossaryTermDetail } from "@/components/glossary/GlossaryTermDetail";
import { BaseballLoading } from "@/components/ui/BaseballLoading";
import { getGlossaryTermIds, getGlossaryTermPageData } from "@/lib/glossary/service";

interface GlossaryTermPageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  const ids = await getGlossaryTermIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }: GlossaryTermPageProps): Promise<Metadata> {
  const { id } = await params;
  const data = await getGlossaryTermPageData(id);

  if (!data) {
    return {
      title: "未找到术语 - 专业术语词典",
    };
  }

  return {
    title: `${data.term.term}（${data.term.englishTerm}）- 专业术语词典`,
    description: data.term.oneLiner,
  };
}

async function GlossaryTermContent({ params }: GlossaryTermPageProps) {
  const { id } = await params;
  const data = await getGlossaryTermPageData(id);

  if (!data) {
    notFound();
  }

  return (
    <GlossaryTermDetail
      term={data.term}
      category={data.category}
      termIndex={data.termIndex}
      totalTerms={data.totalTerms}
      prevTerm={data.prevTerm}
      nextTerm={data.nextTerm}
    />
  );
}

export default function GlossaryTermPage({ params }: GlossaryTermPageProps) {
  return (
    <Suspense
      fallback={
        <div className="relative min-h-[60vh] w-full">
          <BaseballLoading
            visible
            label="加载术语详情"
            className="bg-white/80"
            textClassName="text-[#1D3557]"
          />
        </div>
      }
    >
      <GlossaryTermContent params={params} />
    </Suspense>
  );
}
