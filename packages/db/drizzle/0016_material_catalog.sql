-- Teaching materials use the same category shelves as books. Both columns are
-- optional. A subcategory is stored only with the category it belongs to.

INSERT INTO "categories" ("id", "name") VALUES
  ('biology', 'Biology'),
  ('chemistry', 'Chemistry'),
  ('informatics', 'Informatics'),
  ('languages', 'Languages'),
  ('literature', 'Literature'),
  ('natural_science', 'Natural science'),
  ('man_and_society', 'Man and society'),
  ('homeland', 'Homeland'),
  ('arts', 'Arts'),
  ('technology', 'Technology'),
  ('physical_education', 'Physical education')
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
INSERT INTO "subcategories" ("category_id", "name")
SELECT category_id, name
FROM (VALUES
  ('geography', 'Cartography'),
  ('history', 'Ancient history'),
  ('history', 'Modern history'),
  ('maths', 'Arithmetic'),
  ('maths', 'Probability'),
  ('physics', 'Electricity'),
  ('physics', 'Optics'),
  ('physics', 'Thermodynamics'),
  ('biology', 'Botany'),
  ('biology', 'Zoology'),
  ('biology', 'Human biology'),
  ('chemistry', 'General chemistry'),
  ('chemistry', 'Organic chemistry'),
  ('informatics', 'Programming'),
  ('informatics', 'Information technology'),
  ('languages', 'Kyrgyz language'),
  ('languages', 'Russian language'),
  ('languages', 'English'),
  ('literature', 'Kyrgyz literature'),
  ('literature', 'Russian literature'),
  ('literature', 'World literature'),
  ('natural_science', 'The world around us'),
  ('natural_science', 'Natural science'),
  ('man_and_society', 'Social studies'),
  ('man_and_society', 'Basics of law'),
  ('man_and_society', 'Basics of economics'),
  ('homeland', 'Homeland studies'),
  ('arts', 'Music'),
  ('arts', 'Fine art'),
  ('technology', 'Technology'),
  ('physical_education', 'Physical education'),
  ('physical_education', 'Health')
) AS seed(category_id, name)
WHERE NOT EXISTS (
  SELECT 1 FROM "subcategories" existing
  WHERE existing.category_id = seed.category_id
    AND lower(existing.name) = lower(seed.name)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "subcategories_id_category_idx"
  ON "subcategories" ("id", "category_id");
--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD COLUMN IF NOT EXISTS "category_id" text;
--> statement-breakpoint
ALTER TABLE "teaching_materials" ADD COLUMN IF NOT EXISTS "subcategory_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "teaching_materials"
    ADD CONSTRAINT "teaching_materials_category_id_categories_id_fk"
    FOREIGN KEY ("category_id") REFERENCES "categories"("id");
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "teaching_materials"
    ADD CONSTRAINT "teaching_materials_catalog_fk"
    FOREIGN KEY ("subcategory_id", "category_id")
    REFERENCES "subcategories" ("id", "category_id");
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "teaching_materials"
    ADD CONSTRAINT "teaching_materials_catalog_pair_check"
    CHECK ("subcategory_id" IS NULL OR "category_id" IS NOT NULL);
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
