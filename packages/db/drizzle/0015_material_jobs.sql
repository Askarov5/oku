DO $$ BEGIN
  CREATE TYPE "public"."material_job_status" AS ENUM('queued', 'running', 'done', 'failed');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "material_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "status" "material_job_status" DEFAULT 'queued' NOT NULL,
  "model" text,
  "prompt" text NOT NULL,
  "style" text NOT NULL,
  "language" text NOT NULL,
  "error" text,
  "result" jsonb,
  "preview_prefix" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  "started_at" timestamp with time zone,
  "finished_at" timestamp with time zone
);
