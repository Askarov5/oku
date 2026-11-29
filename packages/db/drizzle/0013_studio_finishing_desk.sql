ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "generation_model" text;
--> statement-breakpoint
ALTER TABLE "lesson_jobs" ADD COLUMN IF NOT EXISTS "options" jsonb;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."content_source" AS ENUM('generated', 'teacher');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "quiz_questions" ADD COLUMN IF NOT EXISTS "source" "public"."content_source" DEFAULT 'generated' NOT NULL;
