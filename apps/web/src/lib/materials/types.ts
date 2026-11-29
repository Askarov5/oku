export type TeachingMaterialKind =
  | "animation"
  | "simulation"
  | "model_3d"
  | "diagram"
  | "game";

export type TeachingMaterialStatus = "draft" | "published" | "archived";

export interface MaterialRef {
  materialId: string;
  version: number;
}

/** Card stored on lesson grounding for the model allowlist. */
export interface GroundingMaterialCard {
  id: string;
  materialId: string;
  version: number;
  name: string;
  kind: TeachingMaterialKind;
  description: string;
  pinned: boolean;
}

/** Published row returned by search. */
export interface MaterialSearchHit {
  id: string;
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: number | null;
  topics: string[];
  posterUrl: string;
  latestVersion: number;
  categoryId: string | null;
  subcategoryId: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
}

/** Resolved bytes for a slide, including archived versions a lesson already cites. */
export interface MaterialPlayback {
  materialId: string;
  version: number;
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  status: TeachingMaterialStatus;
  posterUrl: string;
  entryUrl: string;
  latestVersion: number;
}

export interface MaterialAdminRow {
  id: string;
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: number | null;
  topics: string[];
  status: TeachingMaterialStatus;
  latestVersion: number | null;
  posterUrl: string | null;
  entryUrl: string | null;
  updatedAt: string;
  categoryId: string | null;
  subcategoryId: string | null;
  categoryName: string | null;
  subcategoryName: string | null;
}

export const TEACHING_MATERIAL_KINDS: readonly TeachingMaterialKind[] = [
  "animation",
  "simulation",
  "model_3d",
  "diagram",
  "game",
];

export const MATERIAL_KIND_LABELS: Record<TeachingMaterialKind, string> = {
  animation: "Animation",
  simulation: "Simulation",
  model_3d: "3D model",
  diagram: "Diagram",
  game: "Game",
};

export const MATERIAL_CARD_LIMIT = 12;
export const MATERIAL_DESCRIPTION_CARD_MAX = 280;
export const MATERIAL_NAME_MAX = 80;
export const MATERIAL_DESCRIPTION_MAX = 500;

export const materialSubjectLine = (
  categoryName: string | null | undefined,
  subcategoryName: string | null | undefined,
): string | null => {
  if (!categoryName) return null;
  if (!subcategoryName) return categoryName;
  return `${categoryName} · ${subcategoryName}`;
};
