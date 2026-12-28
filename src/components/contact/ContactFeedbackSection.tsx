"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Send,
  X,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { trackUmamiEvent } from "@/lib/analytics/umami";
import { compressFeedbackImage } from "@/lib/uploads/clientImageCompress";
import type { FeedbackTopic } from "@/lib/validation/feedback";

const TOPIC_OPTIONS: ReadonlyArray<{ id: FeedbackTopic; label: string }> = [
  { id: "bug", label: "遇到 Bug" },
  { id: "rule_correction", label: "规则纠错" },
  { id: "roast", label: "体验吐槽" },
  { id: "suggestion", label: "建议与交流" },
];

const TOPIC_LABELS: Record<FeedbackTopic, string> = {
  bug: "遇到 Bug",
  rule_correction: "规则纠错",
  roast: "体验吐槽",
  suggestion: "建议与交流",
};

const MAX_MESSAGE_LENGTH = 2000;
const MAX_IMAGES = 9;
const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024; // Accept up to 20 MB original photos before compression
const MAX_UPLOAD_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB per compressed image
const MAX_UPLOAD_TOTAL_BYTES = 10 * 1024 * 1024; // 10 MB total per submission
const ACCEPTED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

interface AttachedImage {
  id: string;
  fingerprint: string;
  file: File;
  previewUrl: string;
}

function getFileFingerprint(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export function ContactFeedbackSection() {
  const topicId = useId();
  const pagePathId = useId();
  const messageId = useId();
  const imagesId = useId();
  const contactId = useId();
  const errorId = useId();
  const honeypotId = useId();

  const messageRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlsRef = useRef<Set<string>>(new Set());

  const [topic, setTopic] = useState<FeedbackTopic>("bug");
  const [pagePath, setPagePath] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState("");
  const [images, setImages] = useState<AttachedImage[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [processingImages, setProcessingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  // Clean up object URLs on unmount to avoid leaking browser memory
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  // Keyboard navigation & scroll lock when Lightbox preview is open
  useEffect(() => {
    if (previewIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPreviewIndex(null);
      } else if (e.key === "ArrowLeft" && images.length > 1) {
        setPreviewIndex((idx) =>
          idx === null ? null : (idx - 1 + images.length) % images.length
        );
      } else if (e.key === "ArrowRight" && images.length > 1) {
        setPreviewIndex((idx) =>
          idx === null ? null : (idx + 1) % images.length
        );
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [images.length, previewIndex]);

  const clearError = useCallback(() => {
    setErrorMsg(null);
    setErrorCode(null);
  }, []);

  const addFiles = useCallback(
    async (incoming: File[]) => {
      if (incoming.length === 0) return;
      clearError();

      const remaining = MAX_IMAGES - images.length;
      if (remaining <= 0) {
        setErrorMsg(`最多上传 ${MAX_IMAGES} 张图片`);
        return;
      }

      const existingFingerprints = new Set(images.map((item) => item.fingerprint));
      const validFiles: Array<{ file: File; fingerprint: string }> = [];
      let skippedUnsupported = false;
      let skippedTooLarge = false;
      let skippedDuplicate = false;

      for (const file of incoming) {
        if (!ACCEPTED_MIME_TYPES.has(file.type)) {
          skippedUnsupported = true;
          continue;
        }
        if (file.size > MAX_RAW_IMAGE_BYTES) {
          skippedTooLarge = true;
          continue;
        }
        const fingerprint = getFileFingerprint(file);
        if (
          existingFingerprints.has(fingerprint) ||
          validFiles.some((v) => v.fingerprint === fingerprint)
        ) {
          skippedDuplicate = true;
          continue;
        }
        validFiles.push({ file, fingerprint });
      }

      const toProcess = validFiles.slice(0, remaining);
      if (toProcess.length === 0) {
        if (skippedTooLarge) {
          setErrorMsg("单张原图不能超过 20 MB");
        } else if (skippedUnsupported) {
          setErrorMsg("仅支持 PNG、JPG、WebP、GIF 格式图片");
        } else if (skippedDuplicate) {
          setErrorMsg("已跳过重复选择的图片");
        }
        return;
      }

      setProcessingImages(true);
      try {
        const compressedList = await Promise.all(
          toProcess.map(async (entry) => ({
            fingerprint: entry.fingerprint,
            file: await compressFeedbackImage(entry.file),
          }))
        );

        let runningTotalBytes = images.reduce((sum, item) => sum + item.file.size, 0);
        let skippedTotalLimit = false;
        const nextItems: AttachedImage[] = [];

        for (const entry of compressedList) {
          if (entry.file.size > MAX_UPLOAD_IMAGE_BYTES) {
            skippedTooLarge = true;
            continue;
          }
          if (runningTotalBytes + entry.file.size > MAX_UPLOAD_TOTAL_BYTES) {
            skippedTotalLimit = true;
            continue;
          }
          runningTotalBytes += entry.file.size;
          const previewUrl = URL.createObjectURL(entry.file);
          previewUrlsRef.current.add(previewUrl);
          nextItems.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            fingerprint: entry.fingerprint,
            file: entry.file,
            previewUrl,
          });
        }

        if (nextItems.length > 0) {
          setImages((prev) => [...prev, ...nextItems].slice(0, MAX_IMAGES));
        }

        if (validFiles.length > remaining) {
          setErrorMsg(`最多上传 ${MAX_IMAGES} 张图片，已保留前 ${MAX_IMAGES} 张`);
        } else if (skippedTotalLimit) {
          setErrorMsg("图片总大小不能超过 10 MB，已跳过超出部分");
        } else if (skippedTooLarge) {
          setErrorMsg("部分图片压缩后仍超过 2 MB，已跳过");
        } else if (skippedUnsupported) {
          setErrorMsg("已跳过不支持的文件，仅支持 PNG、JPG、WebP、GIF");
        }
      } finally {
        setProcessingImages(false);
      }
    },
    [clearError, images]
  );

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const selected = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = "";
    void addFiles(selected);
  }

  function handleRemoveImage(id: string) {
    setPreviewIndex(null);
    setImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleClearAllImages() {
    setPreviewIndex(null);
    for (const item of images) {
      URL.revokeObjectURL(item.previewUrl);
      previewUrlsRef.current.delete(item.previewUrl);
    }
    setImages([]);
    clearError();
  }

  function handlePaste(e: ClipboardEvent<HTMLElement>) {
    const clipboardFiles = Array.from(e.clipboardData?.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (clipboardFiles.length > 0) {
      void addFiles(clipboardFiles);
    }
  }

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (isDragging) setIsDragging(false);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const dropped = Array.from(e.dataTransfer.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    if (dropped.length > 0) {
      void addFiles(dropped);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    clearError();

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setErrorMsg("反馈内容至少填写 5 个字");
      messageRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("topic", topic);
      formData.append("message", trimmed);
      if (pagePath.trim()) formData.append("pagePath", pagePath.trim());
      if (contact.trim()) formData.append("contact", contact.trim());
      if (website) formData.append("website", website);
      for (const item of images) {
        formData.append("images", item.file, item.file.name);
      }

      const res = await fetch("/api/feedback", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; code?: string; error?: string }
        | null;

      if (!res.ok) {
        setErrorCode(data?.code ?? null);
        setErrorMsg(
          data?.error ??
            (res.status === 503
              ? "图片暂无法上传，可先提交文字，或发邮件附截图"
              : res.status === 429
                ? "提交过于频繁，请稍后再试"
                : "提交失败，请稍后重试")
        );
        return;
      }

      trackUmamiEvent("contact_feedback_submit", { topic });

      for (const item of images) {
        URL.revokeObjectURL(item.previewUrl);
        previewUrlsRef.current.delete(item.previewUrl);
      }
      setImages([]);
      setPreviewIndex(null);
      setMessage("");
      setPagePath("");
      setContact("");
      setWebsite("");
      setSubmitted(true);
    } catch {
      setErrorMsg("网络请求失败，请检查连接后重试");
    } finally {
      setSubmitting(false);
    }
  }

  const activePreview =
    previewIndex !== null ? images[previewIndex] ?? null : null;

  return (
    <>
      <div
        onPaste={handlePaste}
        className="rounded-2xl border border-[#1D3557]/10 bg-white p-5 shadow-[0_1px_2px_rgba(29,53,87,0.04)] sm:p-6"
      >
        <div aria-live="polite">
          {submitted ? (
            <div className="flex flex-col items-start gap-4 py-4">
              <div className="flex items-center gap-2.5 text-[#1D3557]">
                <CheckCircle2
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="h-5 w-5 shrink-0 text-emerald-600"
                />
                <p className="text-base font-semibold">反馈已提交</p>
              </div>
              <p className="text-sm leading-relaxed text-[#1D3557]/65 [line-break:strict]">
                已收到你的留言，后续会逐条查看并改进。
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="inline-flex h-9 cursor-pointer touch-manipulation items-center rounded-lg border border-[#1D3557]/12 bg-[#FAF8F5] px-4 text-sm font-medium text-[#1D3557] transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#1D3557]/24 hover:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none"
              >
                再写一条
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {/* Hidden honeypot field against automated bots */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor={honeypotId}>Website</label>
                <input
                  id={honeypotId}
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              {/* Row 1: Category select + optional page */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor={topicId}
                    className="block text-sm font-medium text-[#1D3557]"
                  >
                    分类
                  </label>
                  <div className="mt-2">
                    <Select
                      name="topic"
                      items={TOPIC_LABELS}
                      value={topic}
                      onValueChange={(val) => {
                        if (val) setTopic(val as FeedbackTopic);
                      }}
                    >
                      <SelectTrigger id={topicId} aria-label="反馈分类">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TOPIC_OPTIONS.map((opt) => (
                          <SelectItem key={opt.id} value={opt.id}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={pagePathId}
                    className="block text-sm font-medium text-[#1D3557]"
                  >
                    涉及页面
                  </label>
                  <input
                    id={pagePathId}
                    type="text"
                    name="pagePath"
                    maxLength={120}
                    autoComplete="off"
                    value={pagePath}
                    onChange={(e) => setPagePath(e.target.value)}
                    placeholder="如 3D 规则沙盘、主审游戏（选填）…"
                    className="mt-2 h-10 w-full rounded-lg border border-[#1D3557]/14 bg-[#FAF8F5] px-3 text-sm text-[#1D3557] transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[#1D3557]/40 hover:border-[#1D3557]/24 focus-visible:border-[#C81E1E]/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/18 focus-visible:outline-none"
                  />
                </div>
              </div>

              {/* Row 2: Message textarea */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor={messageId}
                    className="text-sm font-medium text-[#1D3557]"
                  >
                    反馈内容 <span className="text-[#C81E1E]">*</span>
                  </label>
                  <span className="font-mono text-xs text-[#1D3557]/45 tabular-nums">
                    {message.length} / {MAX_MESSAGE_LENGTH}
                  </span>
                </div>
                <textarea
                  ref={messageRef}
                  id={messageId}
                  name="message"
                  required
                  rows={4}
                  maxLength={MAX_MESSAGE_LENGTH}
                  autoComplete="off"
                  aria-invalid={Boolean(errorMsg)}
                  aria-describedby={errorMsg ? errorId : undefined}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errorMsg) clearError();
                  }}
                  placeholder="描述遇到的问题、规则错误或建议…"
                  className="mt-2 w-full resize-y rounded-lg border border-[#1D3557]/14 bg-[#FAF8F5] px-3 py-2.5 text-sm leading-relaxed text-[#1D3557] [line-break:strict] transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[#1D3557]/40 hover:border-[#1D3557]/24 focus-visible:border-[#C81E1E]/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/18 focus-visible:outline-none"
                />
              </div>

              {/* Row 3: Image Upload Tray (up to 9 images, supports click, drag-drop, Ctrl+V, lightbox preview) */}
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label
                    htmlFor={imagesId}
                    className="text-sm font-medium text-[#1D3557]"
                  >
                    图片
                  </label>
                  <span className="font-mono text-xs text-[#1D3557]/45 tabular-nums">
                    {images.length} / {MAX_IMAGES}
                  </span>
                </div>

                <input
                  ref={fileInputRef}
                  id={imagesId}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  onChange={handleFileChange}
                  className="sr-only"
                />

                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`mt-2 rounded-xl border border-dashed p-3 transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDragging
                      ? "border-[#C81E1E]/60 bg-[#FAF8F5]"
                      : "border-[#1D3557]/16 bg-[#FAF8F5]/55"
                  }`}
                >
                  {images.length === 0 ? (
                    <button
                      type="button"
                      disabled={processingImages}
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg py-4 text-sm text-[#1D3557]/65 transition-colors duration-150 hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {processingImages ? (
                        <>
                          <Loader2
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="h-4 w-4 animate-spin motion-reduce:animate-none"
                          />
                          <span>压缩处理中…</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus
                            aria-hidden="true"
                            strokeWidth={1.5}
                            className="h-4 w-4 text-[#1D3557]/50"
                          />
                          <span>上传截图或图片（支持粘贴、拖拽，最多 9 张）</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {images.map((item, idx) => (
                        <div
                          key={item.id}
                          className="relative aspect-square overflow-hidden rounded-lg border border-[#1D3557]/10 bg-white"
                        >
                          <button
                            type="button"
                            onClick={() => setPreviewIndex(idx)}
                            aria-label={`放大预览第 ${idx + 1} 张图片`}
                            className="block h-full w-full cursor-zoom-in touch-manipulation focus-visible:ring-2 focus-visible:ring-[#C81E1E]/40 focus-visible:ring-inset focus-visible:outline-none"
                          >
                            {/* Local blob: preview URL; not optimizable by next/image */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.previewUrl}
                              alt={`已添加图片 ${idx + 1}`}
                              width={160}
                              height={160}
                              className="h-full w-full object-cover"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(item.id)}
                            aria-label={`移除第 ${idx + 1} 张图片`}
                            className="absolute top-1 right-1 inline-flex h-6 w-6 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-[#1D3557]/80 text-white transition-[background-color,transform] duration-150 hover:bg-[#C81E1E] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none active:scale-95"
                          >
                            <X
                              aria-hidden="true"
                              strokeWidth={1.5}
                              className="h-3.5 w-3.5"
                            />
                          </button>
                        </div>
                      ))}

                      {images.length < MAX_IMAGES ? (
                        <button
                          type="button"
                          disabled={processingImages}
                          onClick={() => fileInputRef.current?.click()}
                          aria-label="继续添加图片"
                          className="flex aspect-square cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#1D3557]/20 bg-white/80 text-xs text-[#1D3557]/60 transition-[border-color,color,background-color] duration-150 hover:border-[#1D3557]/35 hover:bg-white hover:text-[#1D3557] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {processingImages ? (
                            <Loader2
                              aria-hidden="true"
                              strokeWidth={1.5}
                              className="h-4 w-4 animate-spin motion-reduce:animate-none"
                            />
                          ) : (
                            <>
                              <ImagePlus
                                aria-hidden="true"
                                strokeWidth={1.5}
                                className="h-4 w-4"
                              />
                              <span>添加</span>
                            </>
                          )}
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 4: Contact + Primary Submit */}
              <div className="flex flex-col gap-4 border-t border-[#1D3557]/8 pt-5 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor={contactId}
                    className="block text-sm font-medium text-[#1D3557]"
                  >
                    联系方式
                  </label>
                  <input
                    id={contactId}
                    type="text"
                    name="contact"
                    maxLength={120}
                    autoComplete="off"
                    spellCheck={false}
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="邮箱或微信号（选填）…"
                    className="mt-2 h-10 w-full rounded-lg border border-[#1D3557]/14 bg-[#FAF8F5] px-3 text-sm text-[#1D3557] transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[#1D3557]/40 hover:border-[#1D3557]/24 focus-visible:border-[#C81E1E]/60 focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-[#C81E1E]/18 focus-visible:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || processingImages}
                  className="inline-flex h-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(29,53,87,0.08)] transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[#B01818] focus-visible:ring-2 focus-visible:ring-[#C81E1E]/40 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className="h-4 w-4 animate-spin motion-reduce:animate-none"
                      />
                      <span>提交中…</span>
                    </>
                  ) : (
                    <>
                      <Send
                        aria-hidden="true"
                        strokeWidth={1.5}
                        className="h-4 w-4"
                      />
                      <span>发送反馈</span>
                    </>
                  )}
                </button>
              </div>

              {errorMsg ? (
                <div
                  id={errorId}
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#C81E1E]/20 bg-[#C81E1E]/5 px-3 py-2 text-sm text-[#C81E1E]"
                >
                  <span>{errorMsg}</span>
                  {(errorCode === "IMAGE_UPLOAD_UNAVAILABLE" ||
                    errorCode === "UPLOAD_RATE_LIMITED") &&
                  images.length > 0 ? (
                    <button
                      type="button"
                      onClick={handleClearAllImages}
                      className="shrink-0 cursor-pointer touch-manipulation rounded-md border border-[#C81E1E]/30 bg-white px-2.5 py-1 text-xs font-medium text-[#C81E1E] transition-colors hover:bg-[#C81E1E]/5 focus-visible:ring-2 focus-visible:ring-[#C81E1E]/35 focus-visible:outline-none"
                    >
                      移除图片继续提交文字
                    </button>
                  ) : null}
                </div>
              ) : null}
            </form>
          )}
        </div>
      </div>

      {/* Fullscreen Image Lightbox Preview */}
      {activePreview && previewIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`预览第 ${previewIndex + 1} 张图片`}
          onClick={() => setPreviewIndex(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-[#1D3557]/85 p-4 backdrop-blur-xs sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[88svh] max-w-4xl flex-col items-center gap-3"
          >
            <div className="flex w-full items-center justify-between gap-4 text-sm text-white/90">
              <span className="font-mono tabular-nums">
                {previewIndex + 1} / {images.length}
              </span>
              <button
                type="button"
                onClick={() => setPreviewIndex(null)}
                aria-label="关闭预览"
                className="inline-flex h-9 w-9 cursor-pointer touch-manipulation items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <X aria-hidden="true" strokeWidth={1.5} className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center justify-center">
              {images.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex(
                      (previewIndex - 1 + images.length) % images.length
                    )
                  }
                  aria-label="上一张图片"
                  className="mr-3 hidden h-10 w-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/24 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:inline-flex"
                >
                  <ChevronLeft
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="h-5 w-5"
                  />
                </button>
              ) : null}

              {/* Local blob: preview URL; not optimizable by next/image */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activePreview.previewUrl}
                alt={`预览图片 ${previewIndex + 1}`}
                width={1200}
                height={900}
                className="max-h-[76svh] w-auto max-w-[calc(100vw-2rem)] rounded-xl object-contain shadow-2xl sm:max-w-[72vw]"
              />

              {images.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex((previewIndex + 1) % images.length)
                  }
                  aria-label="下一张图片"
                  className="ml-3 hidden h-10 w-10 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full bg-white/12 text-white transition-colors hover:bg-white/24 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none sm:inline-flex"
                >
                  <ChevronRight
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="h-5 w-5"
                  />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
