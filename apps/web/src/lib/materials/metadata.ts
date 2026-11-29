import type { Category } from "@/lib/catalog";
import {
  MATERIAL_DESCRIPTION_MAX,
  MATERIAL_NAME_MAX,
  TEACHING_MATERIAL_KINDS,
  type TeachingMaterialKind,
} from "./types";
import type { MaterialMetadataInput } from "./store";

const LANGUAGES = new Set(["ky", "ru", "en"]);

export interface MaterialCatalogChoice {
  categoryId: string | null;
  subcategoryId: string | null;
}

export const parseMaterialCatalog = (
  source: {
    categoryId?: unknown;
    subcategoryId?: unknown;
  },
  categories: Category[],
): MaterialCatalogChoice | { error: string } => {
  const categoryId = typeof source.categoryId === "string" ? source.categoryId.trim() : "";
  const subcategoryId =
    typeof source.subcategoryId === "string" ? source.subcategoryId.trim() : "";
  if (!categoryId && !subcategoryId) {
    return { categoryId: null, subcategoryId: null };
  }
  if (!categoryId) return { error: "Choose a category for that subcategory" };
  const category = categories.find((item) => item.id === categoryId);
  if (!category) return { error: "Category is not in the catalog" };
  if (!subcategoryId) return { categoryId, subcategoryId: null };
  const subcategory = category.subcategories.find((item) => item.id === subcategoryId);
  if (!subcategory) return { error: "Subcategory is not in that category" };
  return { categoryId, subcategoryId };
};

export const parseMaterialMetadata = (
  source: {
    name?: unknown;
    description?: unknown;
    kind?: unknown;
    language?: unknown;
    grade?: unknown;
    topics?: unknown;
    categoryId?: unknown;
    subcategoryId?: unknown;
  },
  categories: Category[],
): MaterialMetadataInput | { error: string } => {
  const name = typeof source.name === "string" ? source.name.trim() : "";
  const description =
    typeof source.description === "string" ? source.description.trim() : "";
  const kind = typeof source.kind === "string" ? source.kind : "";
  const language = typeof source.language === "string" ? source.language : "";
  if (!name || name.length > MATERIAL_NAME_MAX) {
    return { error: `Name must be 1–${MATERIAL_NAME_MAX} characters` };
  }
  if (!description || description.length > MATERIAL_DESCRIPTION_MAX) {
    return { error: `Description must be 1–${MATERIAL_DESCRIPTION_MAX} characters` };
  }
  if (!(TEACHING_MATERIAL_KINDS as readonly string[]).includes(kind)) {
    return { error: "Choose what this material is" };
  }
  if (!LANGUAGES.has(language)) {
    return { error: "Language must be ky, ru, or en" };
  }
  let grade: number | null = null;
  if (typeof source.grade === "number" && Number.isFinite(source.grade)) {
    grade = source.grade;
  } else if (typeof source.grade === "string" && source.grade.trim()) {
    const parsed = Number(source.grade);
    if (!Number.isInteger(parsed)) return { error: "Grade must be a whole number" };
    grade = parsed;
  }
  if (grade !== null && (grade < 1 || grade > 12)) {
    return { error: "Grade must be from 1 to 12" };
  }
  const topicsRaw = Array.isArray(source.topics)
    ? source.topics.map((item) => String(item))
    : typeof source.topics === "string"
      ? source.topics.split(",")
      : [];
  const catalog = parseMaterialCatalog(source, categories);
  if ("error" in catalog) return catalog;
  return {
    name,
    description,
    kind: kind as TeachingMaterialKind,
    language,
    grade,
    topics: topicsRaw,
    categoryId: catalog.categoryId,
    subcategoryId: catalog.subcategoryId,
  };
};

export const isMetadataError = (
  value: MaterialMetadataInput | { error: string },
): value is { error: string } => "error" in value;
