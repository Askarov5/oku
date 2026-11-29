import type {
  GroundingMaterialCard,
  MaterialRef,
  TeachingMaterialKind,
} from "./types";
import {
  MATERIAL_CARD_LIMIT,
  MATERIAL_DESCRIPTION_CARD_MAX,
} from "./types";

export interface SnapshotCandidate {
  id: string;
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: number | null;
  topics: string[];
  status: "draft" | "published" | "archived";
  version: number;
}

export interface SnapshotQuery {
  pins: MaterialRef[];
  /** Resolved pin rows, including archived versions. */
  pinRows: SnapshotCandidate[];
  /** Published latest versions in the bank. */
  published: SnapshotCandidate[];
  language: string;
  grade: number | null;
  queryText: string;
}

const tokensOf = (value: string): string[] =>
  value
    .toLowerCase()
    .split(/[^a-z0-9\u0400-\u04ff]+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 2);

const trimDescription = (value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length <= MATERIAL_DESCRIPTION_CARD_MAX) return trimmed;
  return `${trimmed.slice(0, MATERIAL_DESCRIPTION_CARD_MAX - 1)}…`;
};

const scoreCandidate = (
  row: SnapshotCandidate,
  query: SnapshotQuery,
  queryTokens: Set<string>,
): number => {
  let score = 0;
  if (row.language === query.language) score += 4;
  if (query.grade !== null && row.grade === query.grade) score += 2;
  for (const topic of row.topics) {
    if (queryTokens.has(topic.toLowerCase())) score += 3;
  }
  const nameTokens = tokensOf(`${row.name} ${row.description}`);
  for (const token of nameTokens) {
    if (queryTokens.has(token)) score += 1;
  }
  return score;
};

/** Pins first, then the closest published rows, capped at 12 cards. */
export const snapshotMaterialCards = (
  query: SnapshotQuery,
): GroundingMaterialCard[] => {
  const queryTokens = new Set(tokensOf(query.queryText));
  const cards: GroundingMaterialCard[] = [];
  const seen = new Set<string>();

  const push = (row: SnapshotCandidate, pinned: boolean): void => {
    if (cards.length >= MATERIAL_CARD_LIMIT) return;
    const key = `${row.id}:${row.version}`;
    if (seen.has(key)) return;
    seen.add(key);
    cards.push({
      id: `mat-${cards.length + 1}`,
      materialId: row.id,
      version: row.version,
      name: row.name.trim().slice(0, 80),
      kind: row.kind,
      description: trimDescription(row.description),
      pinned,
    });
  };

  for (const pin of query.pins) {
    const row = query.pinRows.find(
      (item) => item.id === pin.materialId && item.version === pin.version,
    );
    if (row) push(row, true);
  }

  const ranked = query.published
    .filter((row) => row.status === "published" && row.language === query.language)
    .map((row) => ({ row, score: scoreCandidate(row, query, queryTokens) }))
    .sort((left, right) => right.score - left.score || left.row.name.localeCompare(right.row.name));

  for (const item of ranked) {
    push(item.row, false);
  }

  return cards;
};

export const interactiveSlideId = (
  materialId: string,
  version: number,
): string => `slide-mat-${materialId}-v${version}`;
