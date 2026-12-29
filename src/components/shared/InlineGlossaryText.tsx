"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowRight, BookOpen, X } from "lucide-react";
import type { GlossaryTermSummary } from "@/data/glossary";
import { QUIZ_INLINE_GLOSSARY } from "@/lib/quiz/inlineGlossary";

export type InlineGlossaryEntry = Pick<
  GlossaryTermSummary,
  "id" | "term" | "englishTerm" | "abbreviation" | "aka" | "oneLiner"
>;

const EMPTY_TERMS: readonly InlineGlossaryEntry[] = [];

const InlineGlossaryTermsContext = createContext<readonly InlineGlossaryEntry[]>(EMPTY_TERMS);

export function InlineGlossaryTermsProvider({
  terms,
  children,
}: {
  terms: readonly InlineGlossaryEntry[];
  children: ReactNode;
}) {
  return (
    <InlineGlossaryTermsContext.Provider value={terms}>
      {children}
    </InlineGlossaryTermsContext.Provider>
  );
}

interface TermLookupIndex {
  byId: Map<string, InlineGlossaryEntry>;
  byAlias: Map<string, string>;
}

const INDEX_CACHE = new WeakMap<readonly InlineGlossaryEntry[], TermLookupIndex>();

function getTermLookupIndex(terms: readonly InlineGlossaryEntry[]): TermLookupIndex {
  const cached = INDEX_CACHE.get(terms);
  if (cached) return cached;

  const byId = new Map<string, InlineGlossaryEntry>();
  const byAlias = new Map<string, string>();

  for (const item of terms) {
    byId.set(item.id, item);
    byAlias.set(item.id.toLowerCase(), item.id);
    byAlias.set(item.term.toLowerCase(), item.id);
    const stripped = item.term.replace(/（[^）]+）/g, "").trim();
    if (stripped) {
      byAlias.set(stripped.toLowerCase(), item.id);
    }
    if (item.abbreviation) {
      byAlias.set(item.abbreviation.toLowerCase(), item.id);
    }
    for (const alias of item.aka ?? []) {
      const key = alias.toLowerCase();
      if (!byAlias.has(key)) {
        byAlias.set(key, item.id);
      }
    }
  }

  const index: TermLookupIndex = { byId, byAlias };
  INDEX_CACHE.set(terms, index);
  return index;
}

function resolveTermIdFromBracket(
  index: TermLookupIndex,
  label: string,
  explicitId?: string
): string | null {
  if (explicitId) return explicitId;
  return index.byAlias.get(label.trim().toLowerCase()) ?? null;
}

function lookupInlineTerm(index: TermLookupIndex, termId: string) {
  const fromGlossary = index.byId.get(termId);
  if (fromGlossary) {
    return {
      id: fromGlossary.id,
      term: fromGlossary.term,
      englishTerm: fromGlossary.englishTerm,
      abbreviation: fromGlossary.abbreviation,
      summary: fromGlossary.oneLiner,
      hasDictionaryEntry: true,
    };
  }
  const fallback = QUIZ_INLINE_GLOSSARY[termId];
  return fallback ? { ...fallback, hasDictionaryEntry: false } : null;
}

interface InlineNode {
  type: "text" | "bold" | "term";
  value: string;
  termId?: string;
  children?: InlineNode[];
}

const BOLD_TOKEN_REGEX = /\*\*([^*]+)\*\*/g;
// Matches `[[label|term-id]]`, `[label|term-id]`, or `[术语]`
const TERM_TOKEN_REGEX = /\[\[([^[\]|]+)\|([a-z0-9-]+)\]\]|\[([^[\]|]+)(?:\|([a-z0-9-]+))?\]/g;
const INLINE_TERM_TOKEN_TEST_REGEX = new RegExp(TERM_TOKEN_REGEX.source);

export function hasInlineGlossaryToken(text: string): boolean {
  return INLINE_TERM_TOKEN_TEST_REGEX.test(text);
}

function parseTermSegments(text: string, index: TermLookupIndex): InlineNode[] {
  const nodes: InlineNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TERM_TOKEN_REGEX.lastIndex = 0;

  while ((match = TERM_TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    const label = match[1] ?? match[3] ?? "";
    const explicitId = match[2] ?? match[4];
    const resolvedId = resolveTermIdFromBracket(index, label, explicitId);

    if (resolvedId) {
      nodes.push({ type: "term", value: label, termId: resolvedId });
    } else {
      nodes.push({ type: "text", value: match[0] });
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push({ type: "text", value: text.slice(lastIndex) });
  }
  return nodes;
}

function parseInlineRichSegments(text: string, index: TermLookupIndex): InlineNode[] {
  const nodes: InlineNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  BOLD_TOKEN_REGEX.lastIndex = 0;

  while ((match = BOLD_TOKEN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(...parseTermSegments(text.slice(lastIndex, match.index), index));
    }
    nodes.push({
      type: "bold",
      value: match[1],
      children: parseTermSegments(match[1], index),
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(...parseTermSegments(text.slice(lastIndex), index));
  }
  return nodes;
}

function renderPopoverSummary(summary: string, index: TermLookupIndex): ReactNode {
  const tokenRe = new RegExp(TERM_TOKEN_REGEX.source, "g");
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRe.exec(summary)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(summary.slice(lastIndex, match.index));
    }
    const label = match[1] ?? match[3] ?? "";
    const explicitId = match[2] ?? match[4];
    const resolvedId = resolveTermIdFromBracket(index, label, explicitId);
    const matchedTerm = resolvedId ? lookupInlineTerm(index, resolvedId) : null;

    if (matchedTerm) {
      const alreadyQuoted =
        match.index > 0 &&
        summary[match.index - 1] === "「" &&
        summary[match.index + match[0].length] === "」";
      nodes.push(
        <strong key={`summary-term-${idx++}`} className="font-semibold text-[#1D3557]">
          {alreadyQuoted ? label : `「${label}」`}
        </strong>
      );
    } else {
      nodes.push(match[0]);
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < summary.length) {
    nodes.push(summary.slice(lastIndex));
  }
  return nodes.length > 0 ? nodes : summary;
}

function InlineTermTrigger({
  label,
  termId,
  lookupIndex,
  currentTermId,
  onNavigateTerm,
}: {
  label: string;
  termId: string;
  lookupIndex: TermLookupIndex;
  currentTermId?: string;
  onNavigateTerm?: (termId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number; placeAbove: boolean } | null>(
    null
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const popoverId = useId();
  const term = lookupInlineTerm(lookupIndex, termId);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const cardW = Math.min(300, window.innerWidth - 24);
    const left = Math.max(
      12,
      Math.min(window.innerWidth - cardW - 12, rect.left + rect.width / 2 - cardW / 2)
    );
    const placeAbove = rect.top > 190;
    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;
    setCoords({ left, top, placeAbove });
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updateCoords);
    window.addEventListener("scroll", updateCoords, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updateCoords);
      window.removeEventListener("scroll", updateCoords, true);
    };
  }, [open, updateCoords]);

  // If this term is already the page currently being viewed, render plain text without popover
  if (!term || (currentTermId && termId === currentTermId)) {
    return <span>{label}</span>;
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-inline-glossary-term="true"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={(e) => {
          e.stopPropagation();
          if (!open) updateCoords();
          setOpen((prev) => !prev);
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
        }}
        className="pointer-events-auto inline cursor-pointer border-b-[1.5px] border-dashed border-[#C81E1E]/60 px-0.5 font-semibold text-[#1D3557] transition-colors duration-150 hover:border-[#C81E1E] hover:bg-[#C81E1E]/6 hover:text-[#C81E1E]"
      >
        {label}
      </button>

      {open &&
        coords &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            id={popoverId}
            role="dialog"
            aria-label={`术语速查：${term.term}`}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: coords.left,
              top: coords.top,
              width: "min(300px, calc(100vw - 24px))",
              transform: coords.placeAbove ? "translateY(-100%)" : "none",
            }}
            className="fixed z-[70] rounded-xl border border-[#1D3557]/12 bg-white p-4 text-left shadow-[0_14px_34px_-10px_rgba(29,53,87,0.22)]"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <BookOpen className="h-4 w-4 shrink-0 text-[#C81E1E]" strokeWidth={1.5} />
                <span className="text-sm font-semibold text-[#1D3557]">{term.term}</span>
                <span className="rounded bg-[#1D3557]/6 px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#1D3557]/70">
                  {term.abbreviation ?? term.englishTerm}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭术语解释"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#1D3557]/45 transition-colors duration-150 hover:bg-slate-100 hover:text-[#1D3557]"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>

            <p className="mt-2 text-[13px] leading-5 text-[#1D3557]/75">
              {renderPopoverSummary(term.summary, lookupIndex)}
            </p>

            {term.hasDictionaryEntry && (
              <div className="mt-3 flex items-center justify-end border-t border-[#1D3557]/8 pt-2.5 text-xs">
                {onNavigateTerm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onNavigateTerm(term.id);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-[#C81E1E] transition-colors duration-150 hover:underline"
                  >
                    <span>查看完整词条</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </button>
                ) : (
                  <Link
                    href={`/glossary/${term.id}`}
                    onClick={() => setOpen(false)}
                    className="inline-flex items-center gap-1 font-medium text-[#C81E1E] transition-colors duration-150 hover:underline"
                  >
                    <span>{currentTermId ? "查看完整词条" : "去术语词典查看"}</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </Link>
                )}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

const TRAILING_PUNCT_RE = /^([，。；：！？、）】》」』”’]+)/;
const BSO_HIGHLIGHT_RE = /(好坏球|出局数|0\s*出局|零出局|不出局|好球(?!带)|坏球|出局)/g;

function renderBsoHighlightedText(text: string, keyPrefix: string) {
  const parts = text.split(BSO_HIGHLIGHT_RE);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    if (!part) return null;
    if (part === "好球") {
      return (
        <span key={`${keyPrefix}-bso-${i}`} className="font-bold text-amber-600">
          {part}
        </span>
      );
    }
    if (part === "坏球") {
      return (
        <span key={`${keyPrefix}-bso-${i}`} className="font-bold text-emerald-600">
          {part}
        </span>
      );
    }
    if (part === "出局") {
      return (
        <span key={`${keyPrefix}-bso-${i}`} className="font-bold text-rose-600">
          {part}
        </span>
      );
    }
    return <span key={`${keyPrefix}-bso-${i}`}>{part}</span>;
  });
}

function renderInlineNodes(
  nodes: InlineNode[],
  lookupIndex: TermLookupIndex,
  keyPrefix = "node",
  currentTermId?: string,
  onNavigateTerm?: (termId: string) => void,
  highlightBso = false
) {
  const result: React.ReactNode[] = [];
  let trimNextLeading = 0;

  for (let idx = 0; idx < nodes.length; idx++) {
    const node = nodes[idx];
    const key = `${keyPrefix}-${idx}`;

    if (node.type === "term" && node.termId) {
      let trailingPunct = "";
      const nextNode = nodes[idx + 1];
      if (nextNode && nextNode.type === "text") {
        const match = nextNode.value.match(TRAILING_PUNCT_RE);
        if (match) {
          trailingPunct = match[1];
          trimNextLeading = trailingPunct.length;
        }
      }

      const trigger = (
        <InlineTermTrigger
          label={node.value}
          termId={node.termId}
          lookupIndex={lookupIndex}
          currentTermId={currentTermId}
          onNavigateTerm={onNavigateTerm}
        />
      );

      if (trailingPunct) {
        result.push(
          <span key={key} className="whitespace-nowrap">
            {trigger}
            {trailingPunct}
          </span>
        );
      } else {
        result.push(<span key={key}>{trigger}</span>);
      }
      continue;
    }

    if (node.type === "bold" && node.children) {
      trimNextLeading = 0;
      result.push(
        <strong key={key} className="font-semibold text-[#1D3557]">
          {renderInlineNodes(
            node.children,
            lookupIndex,
            key,
            currentTermId,
            onNavigateTerm,
            highlightBso
          )}
        </strong>
      );
      continue;
    }

    const textValue = trimNextLeading > 0 ? node.value.slice(trimNextLeading) : node.value;
    trimNextLeading = 0;
    if (textValue) {
      result.push(
        <span key={key}>
          {highlightBso ? renderBsoHighlightedText(textValue, key) : textValue}
        </span>
      );
    }
  }

  return result;
}

export function InlineGlossaryText({
  text,
  className,
  currentTermId,
  onNavigateTerm,
  terms,
  highlightBso = false,
}: {
  text: string;
  className?: string;
  currentTermId?: string;
  onNavigateTerm?: (termId: string) => void;
  terms?: readonly InlineGlossaryEntry[];
  highlightBso?: boolean;
}) {
  const contextTerms = useContext(InlineGlossaryTermsContext);
  const resolvedTerms = terms ?? contextTerms;
  const lookupIndex = useMemo(() => getTermLookupIndex(resolvedTerms), [resolvedTerms]);
  const nodes = useMemo(() => parseInlineRichSegments(text, lookupIndex), [text, lookupIndex]);

  return (
    <span className={className}>
      {renderInlineNodes(nodes, lookupIndex, "node", currentTermId, onNavigateTerm, highlightBso)}
    </span>
  );
}
