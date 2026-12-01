-- "Mapped" check marks on departments in the admin map editor (map_node_marks in src/infrastructure/db/schema.ts).
-- `npm run db:push` only reaches the dev branch: run this once in the Neon SQL
-- Editor against production BEFORE deploying the code that reads it. Safe to re-run.

CREATE TABLE IF NOT EXISTS "map_node_marks" (
	"node_id" text PRIMARY KEY NOT NULL,
	"store_id" text NOT NULL,
	"marked_at" timestamp NOT NULL
);

CREATE INDEX IF NOT EXISTS "map_node_marks_store_id_idx" ON "map_node_marks" USING btree ("store_id");

SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'map_node_marks' ORDER BY ordinal_position;
