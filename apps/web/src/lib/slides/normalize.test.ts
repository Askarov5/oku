import { describe, expect, it } from "vitest";
import {
  buildFigureAllowlist,
  isLegacySlidePayload,
  isLegacyTeacherSlideId,
  normalizeDeck,
  normalizeSlide,
  slideLabel,
} from "./normalize";

describe("isLegacyTeacherSlideId", () => {
  it("treats short slide-N ids as generated, not teacher", () => {
    expect(isLegacyTeacherSlideId("slide-1")).toBe(false);
    expect(isLegacyTeacherSlideId("slide-10")).toBe(false);
  });

  it("treats blank/upload ids as teacher", () => {
    expect(isLegacyTeacherSlideId("slide-1732890123456")).toBe(true);
    expect(isLegacyTeacherSlideId("slide-up-abc")).toBe(true);
    expect(isLegacyTeacherSlideId("slide-asset-1")).toBe(true);
  });
});

describe("normalizeSlide legacy mapping", () => {
  it("maps concept bullets to concept layout", () => {
    const slide = normalizeSlide(
      {
        id: "s1",
        kind: "concept",
        lessonNumber: 1,
        title: "Forces",
        bullets: ["Push", "Pull"],
        formulaOrCallout: null,
        pageRef: "p. 1",
        imageUrl: null,
        imageCaption: null,
        speakerNotes: "note",
      },
      { clampCopy: false },
    );
    expect(slide?.layout).toBe("concept");
    if (slide?.layout === "concept") {
      expect(slide.points).toEqual(["Push", "Pull"]);
    }
  });

  it("maps worked_example to steps", () => {
    const slide = normalizeSlide(
      {
        id: "s2",
        kind: "worked_example",
        title: "Example",
        bullets: ["Step a", "Step b"],
        formulaOrCallout: "E=mc^2",
        speakerNotes: "",
      },
      { clampCopy: false },
    );
    expect(slide?.layout).toBe("steps");
    if (slide?.layout === "steps") {
      expect(slide.steps).toHaveLength(2);
      expect(slide.formula).toBe("E=mc^2");
    }
  });

  it("drops quiz_launch", () => {
    expect(
      normalizeSlide({
        id: "q",
        kind: "quiz_launch",
        title: "Quiz",
        bullets: ["/play/x"],
      }),
    ).toBeNull();
  });
});

describe("slideLabel", () => {
  it("falls back on statement slides", () => {
    expect(
      slideLabel({
        id: "s",
        layout: "statement",
        lessonNumber: 1,
        pageRef: null,
        speakerNotes: "",
        sentence: "Remember this",
        formula: null,
      }),
    ).toBe("Remember this");
  });
});

describe("normalizeDeck", () => {
  it("forces title first and statement last", () => {
    const deck = normalizeDeck(
      [
        {
          id: "a",
          layout: "concept",
          title: "A",
          points: ["one"],
          speakerNotes: "",
        },
        {
          id: "b",
          layout: "concept",
          title: "B",
          points: ["two"],
          speakerNotes: "",
        },
        {
          id: "c",
          layout: "concept",
          title: "C",
          points: ["three"],
          speakerNotes: "",
        },
      ],
      { clampCopy: false, slideCount: 3, lessonTitle: "Unit" },
    );
    expect(deck[0]?.layout).toBe("title");
    expect(deck[deck.length - 1]?.layout).toBe("statement");
  });

  it("clamps Cyrillic long titles by character ceiling", () => {
    const long =
      "Кинетическая энергия быстрого футбольного удара по воротам вратаря";
    const slide = normalizeSlide(
      {
        id: "cyr",
        layout: "concept",
        title: long,
        points: ["точка"],
        speakerNotes: "",
      },
      { clampCopy: true },
    );
    expect(slide?.layout).toBe("concept");
    if (slide?.layout === "concept") {
      expect(slide.title.length).toBeLessThanOrEqual(64);
    }
  });

  it("resolves figureId from allowlist", () => {
    const figures = buildFigureAllowlist([
      { url: "https://cdn.example/fig.webp", caption: "Lever" },
    ]);
    const slide = normalizeSlide(
      {
        id: "f",
        layout: "figure",
        title: "Diagram",
        figureId: "fig-1",
        caption: "",
        speakerNotes: "",
      },
      { clampCopy: false, figures },
    );
    expect(slide?.layout).toBe("figure");
    if (slide?.layout === "figure") {
      expect(slide.imageUrl).toBe("https://cdn.example/fig.webp");
      expect(slide.caption).toBe("Lever");
    }
  });

  it("preserves long teacher copy when clampCopy is false", () => {
    const longPoint =
      "This is a deliberately long teacher-edited point that should remain intact without truncation even though it exceeds the model word cap.";
    const slide = normalizeSlide(
      {
        id: "t",
        layout: "concept",
        title: "Edited",
        points: [longPoint],
        speakerNotes: "",
      },
      { clampCopy: false },
    );
    expect(slide?.layout).toBe("concept");
    if (slide?.layout === "concept") {
      expect(slide.points[0]).toBe(longPoint);
    }
  });

  it("detects legacy payloads", () => {
    expect(
      isLegacySlidePayload([
        { id: "1", kind: "concept", title: "A", bullets: [] },
      ]),
    ).toBe(true);
    expect(
      isLegacySlidePayload([
        { id: "1", layout: "concept", title: "A", points: [] },
      ]),
    ).toBe(false);
  });

  it("appends includeAsSlide assets", () => {
    const deck = normalizeDeck(
      [
        {
          id: "a",
          layout: "title",
          title: "Open",
          kicker: "",
          lede: "",
          speakerNotes: "",
        },
      ],
      {
        clampCopy: false,
        includeAsSlideAssets: [
          { id: "u1", url: "https://cdn.example/u.png", name: "Upload.png" },
        ],
      },
    );
    expect(deck.some((slide) => slide.layout === "figure")).toBe(true);
  });

  it("keeps an interactive slide instead of turning it into a concept", () => {
    const slide = normalizeSlide(
      {
        id: "slide-mat-abc-v1",
        layout: "interactive",
        materialId: "abc",
        version: 1,
        placement: "panel",
        title: "Free kick",
        caption: null,
        speakerNotes: "Show the model.",
        source: "teacher",
      },
      { clampCopy: false },
    );
    expect(slide?.layout).toBe("interactive");
    if (slide?.layout === "interactive") {
      expect(slide.materialId).toBe("abc");
      expect(slide.version).toBe(1);
      expect(slide.placement).toBe("panel");
      expect(slide.source).toBe("teacher");
    }
  });

  it("keeps interactive slides in a deck beside the title and statement", () => {
    const deck = normalizeDeck(
      [
        {
          id: "a",
          layout: "concept",
          title: "Open",
          points: ["one"],
          speakerNotes: "",
        },
        {
          id: "mat",
          layout: "interactive",
          materialId: "abc",
          version: 2,
          placement: "full",
          title: "",
          caption: null,
          speakerNotes: "",
        },
        {
          id: "b",
          layout: "concept",
          title: "Close",
          points: ["two"],
          speakerNotes: "",
        },
      ],
      { clampCopy: false, lessonTitle: "Unit" },
    );
    expect(deck[0]?.layout).toBe("title");
    expect(deck[1]?.layout).toBe("interactive");
    expect(deck[deck.length - 1]?.layout).toBe("statement");
  });
});
