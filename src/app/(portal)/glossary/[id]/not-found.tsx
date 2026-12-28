import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function GlossaryTermNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-5xl items-start px-4 py-12 sm:px-6 md:px-8 lg:px-10">
      <div className="max-w-lg space-y-4">
        <p className="font-mono text-xs font-medium text-[#C81E1E]">404</p>
        <h1 className="text-2xl font-bold tracking-tight text-[#1D3557]">没有找到这条术语</h1>
        <p className="text-sm leading-6 text-[#1D3557]/70">
          可能词条链接已调整，或该术语尚未收录。你可以从左侧目录搜索，或回到术语总览重新挑选。
        </p>
        <Link
          href="/glossary"
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#C81E1E] px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#B01818]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          <span>返回术语总览</span>
        </Link>
      </div>
    </div>
  );
}
