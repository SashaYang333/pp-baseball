import type { ReactNode } from "react";
import Link from "next/link";
import type {
  ComicSlide,
  RuleRichContent,
  RuleTextPart,
  RuleTextTone,
} from "@/data/rules/types";

const TONE_CLASS_MAP: Record<RuleTextTone, string> = {
  strike: "font-bold text-amber-600",
  ball: "font-bold text-emerald-600",
  out: "font-bold text-rose-600",
  bold: "font-bold text-slate-950",
  defense: "font-bold text-[#1D4ED8]",
  offense: "font-bold text-[#E63946]",
  foul: "font-bold text-orange-600",
};

function splitRichParagraphs(content: RuleRichContent): RuleRichContent[] {
  if (typeof content === "string") {
    return content.split("\n");
  }

  const paragraphs: RuleTextPart[][] = [[]];
  for (const part of content) {
    if (typeof part === "string") {
      const segments = part.split("\n");
      segments.forEach((seg, i) => {
        if (i > 0) {
          paragraphs.push([]);
        }
        if (seg) {
          paragraphs[paragraphs.length - 1].push(seg);
        }
      });
    } else {
      paragraphs[paragraphs.length - 1].push(part);
    }
  }
  return paragraphs;
}

export function RuleRichText({
  content,
  renderText,
}: {
  content: RuleRichContent;
  renderText?: (text: string) => ReactNode;
}) {
  if (typeof content === "string") {
    return <>{renderText ? renderText(content) : content}</>;
  }

  return (
    <>
      {content.map((part, idx) =>
        typeof part === "string" ? (
          <span key={`txt-${idx}`}>{renderText ? renderText(part) : part}</span>
        ) : (
          <span key={`${part.tone}-${idx}`} className={TONE_CLASS_MAP[part.tone]}>
            {renderText ? renderText(part.text) : part.text}
          </span>
        )
      )}
    </>
  );
}

export function RuleHighlight({
  content,
  renderText,
  showIcon = true,
}: {
  content: RuleRichContent;
  renderText?: (text: string) => ReactNode;
  showIcon?: boolean;
}) {
  const lines = splitRichParagraphs(content);

  return (
    <>
      {lines.map((line, idx) => (
        <p key={idx} className={idx > 0 ? "mt-1" : undefined}>
          {showIcon && <span className="mr-1 text-amber-600">✦</span>}
          <RuleRichText content={line} renderText={renderText} />
        </p>
      ))}
    </>
  );
}

interface RuleNarrationProps {
  narration: RuleRichContent;
  link?: ComicSlide["link"];
  firstParagraphClassName: string;
  nextParagraphClassName: string;
  lastParagraphExtraClassName?: string;
  renderText?: (text: string) => ReactNode;
}

export function RuleNarration({
  narration,
  link,
  firstParagraphClassName,
  nextParagraphClassName,
  lastParagraphExtraClassName = "",
  renderText,
}: RuleNarrationProps) {
  const paragraphs = splitRichParagraphs(narration);

  return (
    <>
      {paragraphs.map((paragraph, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === paragraphs.length - 1;
        const className = [
          isFirst ? firstParagraphClassName : nextParagraphClassName,
          isLast ? lastParagraphExtraClassName : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <p key={idx} className={className}>
            <RuleRichText content={paragraph} renderText={renderText} />
            {isLast && link && (
              <>
                {" "}
                <Link
                  href={link.href}
                  className="inline font-semibold text-blue-600 underline decoration-blue-500/55 underline-offset-2 transition hover:text-blue-700"
                >
                  {link.label}
                </Link>
              </>
            )}
          </p>
        );
      })}
    </>
  );
}
