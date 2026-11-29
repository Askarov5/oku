DO $$ BEGIN
  CREATE TYPE "public"."teaching_material_kind" AS ENUM('animation', 'simulation', 'model_3d', 'diagram', 'game');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."teaching_material_status" AS ENUM('draft', 'published', 'archived');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "public"."teaching_material_format" AS ENUM('html_bundle');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "teaching_materials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "description" text NOT NULL,
  "kind" "teaching_material_kind" NOT NULL,
  "language" text NOT NULL,
  "grade" integer,
  "topics" text[] DEFAULT '{}'::text[] NOT NULL,
  "status" "teaching_material_status" DEFAULT 'draft' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "teaching_material_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "material_id" uuid NOT NULL,
  "version" integer NOT NULL,
  "format" "teaching_material_format" DEFAULT 'html_bundle' NOT NULL,
  "storage_prefix" text NOT NULL,
  "poster_key" text NOT NULL,
  "byte_size" integer NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "teaching_material_versions" ADD CONSTRAINT "teaching_material_versions_material_id_teaching_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."teaching_materials"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "teaching_material_versions_material_version_idx" ON "teaching_material_versions" USING btree ("material_id","version");
--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN IF NOT EXISTS "material_pins" jsonb DEFAULT '[]'::jsonb NOT NULL;
