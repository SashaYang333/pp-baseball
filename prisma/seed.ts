import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_OVERVIEW_CONFIG,
  GLOSSARY_TERMS,
} from "../src/data/glossary";
import { QUIZ_PACKS } from "../src/data/quiz/packs";
import { resolveMockGlossaryTerm } from "../src/lib/glossary/mockScenes";
import type { QuizLevel } from "../src/lib/quiz/types";

for (const envFile of [".env.local", ".env"]) {
  const fullPath = path.resolve(process.cwd(), envFile);
  if (fs.existsSync(fullPath)) {
    dotenv.config({ path: fullPath, override: false });
  }
}

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

async function main() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error("DATABASE_URL is required to run prisma/seed.ts");
  }

  const pool = new Pool({ connectionString, max: 5 });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  try {
    console.log("[seed] Upserting glossary categories...");
    for (const cat of GLOSSARY_CATEGORIES) {
      await prisma.glossaryCategory.upsert({
        where: { id: cat.id },
        update: {
          order: cat.order,
          title: cat.title,
          shortTitle: cat.shortTitle,
          description: cat.description,
        },
        create: {
          id: cat.id,
          order: cat.order,
          title: cat.title,
          shortTitle: cat.shortTitle,
          description: cat.description,
        },
      });
    }

    console.log(`[seed] Upserting ${GLOSSARY_TERMS.length} glossary terms...`);
    for (let i = 0; i < GLOSSARY_TERMS.length; i += 1) {
      const resolved = resolveMockGlossaryTerm(GLOSSARY_TERMS[i]);
      const data = {
        categoryId: resolved.category,
        sortOrder: i,
        term: resolved.term,
        englishTerm: resolved.englishTerm,
        abbreviation: resolved.abbreviation ?? null,
        aka: resolved.aka ? toJsonValue(resolved.aka) : Prisma.JsonNull,
        level: resolved.level,
        oneLiner: resolved.oneLiner,
        explanation: toJsonValue(resolved.explanation),
        tip: resolved.tip ? toJsonValue(resolved.tip) : Prisma.JsonNull,
        stage: resolved.stage ? toJsonValue(resolved.stage) : Prisma.JsonNull,
        widget: resolved.widget ? toJsonValue(resolved.widget) : Prisma.JsonNull,
        interactiveLab: resolved.interactiveLab ?? null,
        relatedIds: resolved.relatedIds
          ? toJsonValue(resolved.relatedIds)
          : Prisma.JsonNull,
        practiceLink: resolved.practiceLink
          ? toJsonValue(resolved.practiceLink)
          : Prisma.JsonNull,
        hasStage: Boolean(resolved.stage),
      };

      await prisma.glossaryTermRecord.upsert({
        where: { id: resolved.id },
        update: data,
        create: {
          id: resolved.id,
          ...data,
        },
      });
    }

    console.log("[seed] Upserting glossary overview config...");
    await prisma.glossaryConfigRecord.upsert({
      where: { key: "overview" },
      update: {
        value: toJsonValue(GLOSSARY_OVERVIEW_CONFIG),
      },
      create: {
        key: "overview",
        value: toJsonValue(GLOSSARY_OVERVIEW_CONFIG),
      },
    });

    let totalQuiz = 0;
    for (const level of [1, 2, 3] as QuizLevel[]) {
      const questions = QUIZ_PACKS[level];
      for (let idx = 0; idx < questions.length; idx += 1) {
        const q = questions[idx];
        const data = {
          level,
          sortOrder: idx,
          ruleStandard: q.ruleStandard,
          schemaVersion: q.schemaVersion,
          title: q.title,
          situationSummary: q.situationSummary,
          tags: toJsonValue(q.tags),
          payload: toJsonValue(q),
        };
        await prisma.quizQuestionRecord.upsert({
          where: { id: q.id },
          update: data,
          create: {
            id: q.id,
            ...data,
          },
        });
        totalQuiz += 1;
      }
    }

    console.log(
      `[seed] Done! Categories: ${GLOSSARY_CATEGORIES.length}, Terms: ${GLOSSARY_TERMS.length}, Quiz Questions: ${totalQuiz}.`
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
