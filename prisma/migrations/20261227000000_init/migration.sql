-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "glossary_categories" (
    "id" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "short_title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "glossary_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "glossary_terms" (
    "id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "term" TEXT NOT NULL,
    "english_term" TEXT NOT NULL,
    "abbreviation" TEXT,
    "aka" JSONB,
    "level" TEXT NOT NULL,
    "one_liner" TEXT NOT NULL,
    "explanation" JSONB NOT NULL,
    "tip" JSONB,
    "stage" JSONB,
    "widget" JSONB,
    "interactive_lab" TEXT,
    "related_ids" JSONB,
    "practice_link" JSONB,
    "has_stage" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "glossary_terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "glossary_configs" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "glossary_configs_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "quiz_questions" (
    "id" TEXT NOT NULL,
    "level" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "rule_standard" TEXT NOT NULL DEFAULT 'OBR',
    "schema_version" TEXT NOT NULL DEFAULT '1.0',
    "title" TEXT NOT NULL,
    "situation_summary" TEXT NOT NULL,
    "tags" JSONB NOT NULL,
    "payload" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quiz_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_records" (
    "id" BIGSERIAL NOT NULL,
    "game_id" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "outcome" TEXT NOT NULL,
    "score" INTEGER,
    "attempts" INTEGER,
    "duration_ms" INTEGER NOT NULL,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedback_messages" (
    "id" BIGSERIAL NOT NULL,
    "topic" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "page_path" TEXT,
    "contact" TEXT,
    "status" TEXT NOT NULL DEFAULT 'new',
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "feedback_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "glossary_categories_order_idx" ON "glossary_categories"("order");

-- CreateIndex
CREATE INDEX "glossary_terms_category_id_sort_order_idx" ON "glossary_terms"("category_id", "sort_order");

-- CreateIndex
CREATE INDEX "glossary_terms_level_idx" ON "glossary_terms"("level");

-- CreateIndex
CREATE INDEX "quiz_questions_level_sort_order_idx" ON "quiz_questions"("level", "sort_order");

-- CreateIndex
CREATE INDEX "game_records_game_id_difficulty_created_at_idx" ON "game_records"("game_id", "difficulty", "created_at");

-- CreateIndex
CREATE INDEX "game_records_created_at_idx" ON "game_records"("created_at");

-- CreateIndex
CREATE INDEX "feedback_messages_status_created_at_idx" ON "feedback_messages"("status", "created_at");

-- CreateIndex
CREATE INDEX "feedback_messages_topic_created_at_idx" ON "feedback_messages"("topic", "created_at");

-- AddForeignKey
ALTER TABLE "glossary_terms" ADD CONSTRAINT "glossary_terms_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "glossary_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
