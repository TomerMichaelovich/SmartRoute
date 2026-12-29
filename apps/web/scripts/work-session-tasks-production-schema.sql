-- The task picked when clocking in (work_sessions.task_kind / task_note in src/infrastructure/db/schema.ts).
-- `npm run db:push` only reaches the dev branch: run this once in the Neon SQL
-- Editor against production BEFORE deploying the code that reads it. Safe to re-run.
-- Additive only: existing rows keep null and show as "ללא משימה".

ALTER TABLE "work_sessions" ADD COLUMN IF NOT EXISTS "task_kind" text;
ALTER TABLE "work_sessions" ADD COLUMN IF NOT EXISTS "task_note" text;

SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'work_sessions' ORDER BY ordinal_position;
