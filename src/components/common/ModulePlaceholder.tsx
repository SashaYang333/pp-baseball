import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HOME_CONTENT_HREF } from "@/config";

interface ModulePlaceholderProps {
  badge: string;
  title: string;
  description: string;
  sections: {
    title: string;
    note: string;
  }[];
}

export function ModulePlaceholder({
  badge,
  title,
  description,
  sections,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <div className="space-y-3 border-l-4 border-[#C81E1E] pl-4">
        <Badge className="bg-[#1D3557] text-white hover:bg-[#1D3557]">
          {badge}
        </Badge>
        <h1 className="text-3xl font-black tracking-tight text-[#1D3557]">
          {title}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {sections.map((section, idx) => (
          <Card
            key={section.title}
            className="border-border/80 bg-white shadow-xs transition-colors hover:border-[#C81E1E]/50"
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base font-bold text-[#1D3557]">
                  {section.title}
                </CardTitle>
                <span className="font-mono text-xs font-bold text-[#C81E1E]">
                  0{idx + 1}
                </span>
              </div>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {section.note}
            </CardContent>
          </Card>
        ))}
      </div>

      <div>
        <Link
          href={HOME_CONTENT_HREF}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#1D3557]/20 bg-white px-4 text-sm font-semibold text-[#1D3557] transition-colors hover:border-[#C81E1E] hover:text-[#C81E1E]"
        >
          <ArrowLeft className="h-4 w-4" />
          返回首页
        </Link>
      </div>
    </div>
  );
}
