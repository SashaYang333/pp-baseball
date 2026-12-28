import { z } from "zod";

export const GAME_IDS = ["umpire", "batting", "pitching"] as const;
export const GAME_DIFFICULTIES = ["easy", "hard"] as const;
export const GAME_OUTCOMES = ["won", "lost"] as const;

export const gameRecordSubmissionSchema = z.object({
  gameId: z.enum(GAME_IDS),
  difficulty: z.enum(GAME_DIFFICULTIES),
  outcome: z.enum(GAME_OUTCOMES),
  score: z.number().int().min(0).max(10_000).optional(),
  attempts: z.number().int().min(0).max(10_000).optional(),
  durationMs: z.number().int().min(500).max(3_600_000),
  metadata: z
    .record(z.string(), z.union([z.string().max(64), z.number(), z.boolean()]))
    .optional()
    .refine((val) => !val || Object.keys(val).length <= 10, {
      message: "metadata最多包含10个字段",
    }),
});

export type GameRecordSubmissionInput = z.infer<
  typeof gameRecordSubmissionSchema
>;
