import { z } from "zod";

export const FEEDBACK_TOPICS = [
  "bug",
  "rule_correction",
  "roast",
  "suggestion",
] as const;

export type FeedbackTopic = (typeof FEEDBACK_TOPICS)[number];

export const FEEDBACK_STATUSES = [
  "new",
  "reviewed",
  "resolved",
  "archived",
] as const;

export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export const feedbackSubmissionSchema = z.object({
  topic: z.enum(FEEDBACK_TOPICS),
  message: z
    .string()
    .trim()
    .min(5, "反馈内容请至少填写 5 个字")
    .max(2000, "反馈内容不能超过 2000 字"),
  pagePath: z
    .string()
    .trim()
    .max(120, "页面描述不能超过 120 字")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  contact: z
    .string()
    .trim()
    .max(120, "联系方式不能超过 120 字")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  /** Hidden honeypot field: real users never fill this; bots often do. */
  website: z.string().max(200).optional(),
});

export type FeedbackSubmissionInput = z.infer<typeof feedbackSubmissionSchema>;
