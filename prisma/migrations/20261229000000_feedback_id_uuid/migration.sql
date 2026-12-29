-- Migrate feedback_messages.id from BIGSERIAL to UUID text while preserving existing rows
ALTER TABLE "feedback_messages" ALTER COLUMN "id" DROP DEFAULT;
DROP SEQUENCE IF EXISTS "feedback_messages_id_seq";
ALTER TABLE "feedback_messages"
  ALTER COLUMN "id" TYPE TEXT USING gen_random_uuid()::text;
