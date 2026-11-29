import { describe, expect, it } from "vitest";
import { snapshotMaterialCards, type SnapshotCandidate } from "./catalog";

const published = (
  id: string,
  name: string,
  topics: string[],
  extra: Partial<SnapshotCandidate> = {},
): SnapshotCandidate => ({
  id,
  name,
  description: `${name} shows the idea.`,
  kind: "simulation",
  language: "en",
  grade: 9,
  topics,
  status: "published",
  version: 1,
  ...extra,
});

describe("snapshotMaterialCards", () => {
  it("puts teacher pins first and hides drafts from the rest of the list", () => {
    const pin = published("pin-id", "Free kick", ["force"], {
      status: "archived",
      version: 2,
    });
    const cards = snapshotMaterialCards({
      pins: [{ materialId: "pin-id", version: 2 }],
      pinRows: [pin],
      published: [
        published("other", "Trade map", ["trade"], { language: "ru" }),
        published("kick", "Shot speed", ["force", "speed"]),
      ],
      language: "en",
      grade: 9,
      queryText: "Forces and free kicks",
    });
    expect(cards[0]).toMatchObject({
      id: "mat-1",
      materialId: "pin-id",
      version: 2,
      pinned: true,
    });
    expect(cards.some((card) => card.materialId === "other")).toBe(false);
    expect(cards.some((card) => card.materialId === "kick")).toBe(true);
  });

  it("does not put a draft into the allowlist", () => {
    const cards = snapshotMaterialCards({
      pins: [],
      pinRows: [],
      published: [
        published("drafty", "Hidden", ["force"], { status: "draft" }),
      ],
      language: "en",
      grade: 9,
      queryText: "force",
    });
    expect(cards).toHaveLength(0);
  });
});
