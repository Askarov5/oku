import type {
  CompareColumn,
  ConceptSlide,
  FigureSlide,
  InteractiveSlide,
  NormalizeDeckOptions,
  NormalizeSlideOptions,
  SlideFigureAllowlistItem,
  SlideLayout,
  StatementSlide,
  StepsSlide,
  TeachingSlide,
  TimelineEvent,
  TitleSlide,
} from "./types";
import { SLIDE_LAYOUT_LABELS } from "./types";

const TITLE_WORDS = 8;
const TITLE_CHARS = 64;
const POINT_WORDS = 14;
const POINT_CHARS = 110;
const LEDE_WORDS = 20;
const LEDE_CHARS = 160;
const COMPARE_LABEL_WORDS = 4;
const COMPARE_LABEL_CHARS = 32;
const COMPARE_POINT_WORDS = 10;
const COMPARE_POINT_CHARS = 80;

const MAX_CONCEPT_POINTS = 4;
const MAX_STEPS = 5;
const MAX_COMPARE_POINTS = 3;
const MAX_OBJECTIVES = 4;
const MAX_TIMELINE = 5;

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

const asString = (value: unknown, fallback = ""): string =>
  typeof value === "string" ? value : fallback;

const asNullableString = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const asNumber = (value: unknown, fallback = 1): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
};

const asStringArray = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item) => item.length > 0);
};

const clampText = (
  value: string,
  maxWords: number,
  maxChars: number,
  clamp: boolean,
): string => {
  const trimmed = value.trim().replace(/\s+/g, " ");
  if (!clamp) return trimmed;
  const words = trimmed.split(" ").filter(Boolean);
  const byWords =
    words.length > maxWords ? words.slice(0, maxWords).join(" ") : trimmed;
  if (byWords.length <= maxChars) return byWords;
  const cut = byWords.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 24 ? cut.slice(0, lastSpace) : cut).trim();
};

const clampList = (
  items: string[],
  maxItems: number,
  maxWords: number,
  maxChars: number,
  clamp: boolean,
): string[] =>
  items
    .slice(0, maxItems)
    .map((item) => clampText(item, maxWords, maxChars, clamp))
    .filter((item) => item.length > 0);

const normalizeColumn = (
  value: unknown,
  clamp: boolean,
): CompareColumn => {
  const raw = asRecord(value);
  return {
    label: clampText(
      asString(raw.label),
      COMPARE_LABEL_WORDS,
      COMPARE_LABEL_CHARS,
      clamp,
    ),
    points: clampList(
      asStringArray(raw.points),
      MAX_COMPARE_POINTS,
      COMPARE_POINT_WORDS,
      COMPARE_POINT_CHARS,
      clamp,
    ),
  };
};

/**
 * Teacher-authored slide ids from blank/upload before `source` existed.
 * Generated slides use short ids (`slide-1`); teacher blanks use `slide-${Date.now()}`.
 */
export const isLegacyTeacherSlideId = (id: string): boolean =>
  id.startsWith("slide-up-") ||
  id.startsWith("slide-asset-") ||
  /^slide-\d{10,}$/.test(id);

export const resolveSlideSource = (
  raw: Record<string, unknown>,
  id: string,
): "generated" | "teacher" => {
  if (raw.source === "teacher" || raw.source === "generated") {
    return raw.source;
  }
  return isLegacyTeacherSlideId(id) ? "teacher" : "generated";
};

const baseFields = (
  raw: Record<string, unknown>,
): Pick<
  TeachingSlide,
  "id" | "lessonNumber" | "pageRef" | "speakerNotes" | "source"
> => {
  const id = asString(raw.id, `slide-${Date.now()}`);
  return {
    id,
    lessonNumber: asNumber(raw.lessonNumber, 1),
    pageRef: asNullableString(raw.pageRef),
    speakerNotes: asString(raw.speakerNotes),
    source: resolveSlideSource(raw, id),
  };
};

const resolveFigureUrl = (
  raw: Record<string, unknown>,
  figures: Record<string, SlideFigureAllowlistItem> | undefined,
): { imageUrl: string; caption: string } | null => {
  const figureId = asNullableString(raw.figureId);
  if (figureId && figures?.[figureId]?.url) {
    const fig = figures[figureId]!;
    return {
      imageUrl: fig.url,
      caption:
        asNullableString(raw.caption) ??
        fig.caption ??
        fig.description ??
        "Figure",
    };
  }

  const imageUrl = asNullableString(raw.imageUrl);
  if (!imageUrl) return null;

  // Only keep URLs that match an allowlisted figure when an allowlist is present.
  if (figures && Object.keys(figures).length > 0) {
    const allowed = Object.values(figures).some((fig) => fig.url === imageUrl);
    if (!allowed && !imageUrl.startsWith("data:")) return null;
  }

  return {
    imageUrl,
    caption: asNullableString(raw.caption) ?? "Figure",
  };
};

const fromLegacyKind = (
  raw: Record<string, unknown>,
): Record<string, unknown> => {
  if (typeof raw.layout === "string") return raw;

  const kind = asString(raw.kind);
  if (kind === "quiz_launch") {
    return { ...raw, layout: "quiz_launch" };
  }

  const bullets = asStringArray(raw.bullets);
  const formula = asNullableString(raw.formulaOrCallout);
  const imageUrl = asNullableString(raw.imageUrl);
  const title = asString(raw.title, "Slide");

  if (kind === "worked_example") {
    return {
      ...raw,
      layout: "steps",
      title,
      steps: bullets,
      formula,
    };
  }

  if (kind === "uploaded_media") {
    if (imageUrl) {
      return {
        ...raw,
        layout: "figure",
        title,
        imageUrl,
        caption: asNullableString(raw.imageCaption) ?? title,
      };
    }
    return {
      ...raw,
      layout: "concept",
      title,
      points: bullets,
    };
  }

  // concept and unknown kinds
  if (formula && bullets.length === 0) {
    return {
      ...raw,
      layout: "statement",
      sentence: title,
      formula,
    };
  }

  return {
    ...raw,
    layout: "concept",
    title,
    points: bullets.length > 0 ? bullets : formula ? [formula] : [],
  };
};

const demoteToConcept = (
  slide: TeachingSlide,
  title: string,
  points: string[],
): ConceptSlide => ({
  id: slide.id,
  lessonNumber: slide.lessonNumber,
  pageRef: slide.pageRef,
  speakerNotes: slide.speakerNotes,
  layout: "concept",
  title: title || "Concept",
  points: points.slice(0, MAX_CONCEPT_POINTS),
});

const demoteInvalid = (slide: TeachingSlide): TeachingSlide => {
  if (slide.layout === "compare") {
    const leftEmpty = slide.left.points.length === 0 && !slide.left.label;
    const rightEmpty = slide.right.points.length === 0 && !slide.right.label;
    if (leftEmpty || rightEmpty) {
      const points = [
        ...slide.left.points,
        ...slide.right.points,
      ].filter(Boolean);
      return demoteToConcept(slide, slide.title, points);
    }
  }

  if (slide.layout === "statement") {
    if (!slide.sentence && !slide.formula) {
      return demoteToConcept(slide, "Key idea", []);
    }
  }

  if (slide.layout === "figure" && !slide.imageUrl) {
    return demoteToConcept(slide, slide.title, [slide.caption].filter(Boolean));
  }

  if (slide.layout === "objectives" && slide.items.length === 0) {
    return demoteToConcept(slide, slide.title, []);
  }

  if (slide.layout === "definition" && (!slide.term || !slide.definition)) {
    return demoteToConcept(
      slide,
      slide.term || "Definition",
      [slide.definition, slide.example].filter((v): v is string => Boolean(v)),
    );
  }

  if (slide.layout === "quote" && !slide.quote) {
    return demoteToConcept(slide, "Quote", []);
  }

  if (slide.layout === "timeline" && slide.events.length === 0) {
    return demoteToConcept(slide, slide.title, []);
  }

  if (slide.layout === "prompt" && !slide.question) {
    return demoteToConcept(slide, "Discussion", []);
  }

  if (slide.layout === "do_now" && !slide.prompt) {
    return demoteToConcept(slide, "Do now", []);
  }

  return slide;
};

const normalizeEvents = (
  value: unknown,
  clamp: boolean,
): TimelineEvent[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      const raw = asRecord(item);
      return {
        label: clampText(
          asString(raw.label),
          COMPARE_LABEL_WORDS,
          COMPARE_LABEL_CHARS,
          clamp,
        ),
        detail: clampText(
          asString(raw.detail),
          POINT_WORDS,
          POINT_CHARS,
          clamp,
        ),
      };
    })
    .filter((event) => event.label.length > 0 || event.detail.length > 0)
    .slice(0, MAX_TIMELINE);
};

const parseLayout = (
  rawIn: Record<string, unknown>,
  options: NormalizeSlideOptions,
): TeachingSlide | null => {
  const clamp = Boolean(options.clampCopy);
  const raw = fromLegacyKind(rawIn);
  const layout = asString(raw.layout) as SlideLayout | "quiz_launch" | "interactive";

  if (layout === "quiz_launch") return null;

  const base = baseFields(raw);

  if (layout === "interactive") {
    const materialId = asString(raw.materialId).trim();
    const versionRaw = raw.version;
    const version =
      typeof versionRaw === "number" && Number.isInteger(versionRaw) && versionRaw > 0
        ? versionRaw
        : 0;
    if (!materialId || version < 1) return null;
    const placement = raw.placement === "panel" ? "panel" : "full";
    const slide: InteractiveSlide = {
      ...base,
      source: "teacher",
      layout: "interactive",
      materialId,
      version,
      placement,
      title: clampText(asString(raw.title), TITLE_WORDS, TITLE_CHARS, clamp),
      caption: (() => {
        const caption = asNullableString(raw.caption);
        return caption
          ? clampText(caption, LEDE_WORDS, LEDE_CHARS, clamp)
          : null;
      })(),
    };
    return slide;
  }

  switch (layout) {
    case "title": {
      const slide: TitleSlide = {
        ...base,
        layout: "title",
        kicker: clampText(
          asString(raw.kicker, asNullableString(raw.pageRef) ?? ""),
          COMPARE_LABEL_WORDS,
          COMPARE_LABEL_CHARS,
          clamp,
        ),
        title: clampText(
          asString(raw.title, options.lessonTitle ?? "Lesson"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        lede: clampText(asString(raw.lede), LEDE_WORDS, LEDE_CHARS, clamp),
      };
      return slide;
    }
    case "concept": {
      const slide: ConceptSlide = {
        ...base,
        layout: "concept",
        title: clampText(
          asString(raw.title, "Concept"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        points: clampList(
          asStringArray(raw.points),
          MAX_CONCEPT_POINTS,
          POINT_WORDS,
          POINT_CHARS,
          clamp,
        ),
      };
      return slide;
    }
    case "steps": {
      const slide: StepsSlide = {
        ...base,
        layout: "steps",
        title: clampText(
          asString(raw.title, "Steps"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        steps: clampList(
          asStringArray(raw.steps),
          MAX_STEPS,
          POINT_WORDS,
          POINT_CHARS,
          clamp,
        ),
        formula: asNullableString(raw.formula),
      };
      return slide;
    }
    case "compare": {
      const slide = {
        ...base,
        layout: "compare" as const,
        title: clampText(
          asString(raw.title, "Compare"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        left: normalizeColumn(raw.left, clamp),
        right: normalizeColumn(raw.right, clamp),
      };
      return demoteInvalid(slide);
    }
    case "statement": {
      const sentence = asNullableString(raw.sentence);
      const formula = asNullableString(raw.formula);
      const slide: StatementSlide = {
        ...base,
        layout: "statement",
        sentence: sentence
          ? clampText(sentence, LEDE_WORDS, LEDE_CHARS, clamp)
          : null,
        formula,
      };
      return demoteInvalid(slide);
    }
    case "figure": {
      const resolved = resolveFigureUrl(raw, options.figures);
      if (!resolved) {
        return demoteToConcept(
          { ...base, layout: "concept", title: "Figure", points: [] },
          asString(raw.title, "Figure"),
          [],
        );
      }
      const slide: FigureSlide = {
        ...base,
        layout: "figure",
        title: clampText(
          asString(raw.title, "Figure"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        imageUrl: resolved.imageUrl,
        caption: clampText(
          resolved.caption,
          LEDE_WORDS,
          LEDE_CHARS,
          clamp,
        ),
      };
      return demoteInvalid(slide);
    }
    case "objectives":
      return demoteInvalid({
        ...base,
        layout: "objectives",
        title: clampText(
          asString(raw.title, "Objectives"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        items: clampList(
          asStringArray(raw.items),
          MAX_OBJECTIVES,
          POINT_WORDS,
          POINT_CHARS,
          clamp,
        ),
      });
    case "definition":
      return demoteInvalid({
        ...base,
        layout: "definition",
        term: clampText(
          asString(raw.term, "Term"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        definition: clampText(
          asString(raw.definition),
          LEDE_WORDS,
          LEDE_CHARS,
          clamp,
        ),
        example: (() => {
          const example = asNullableString(raw.example);
          return example
            ? clampText(example, LEDE_WORDS, LEDE_CHARS, clamp)
            : null;
        })(),
      });
    case "quote":
      return demoteInvalid({
        ...base,
        layout: "quote",
        quote: clampText(asString(raw.quote), LEDE_WORDS, LEDE_CHARS, clamp),
        attribution: asNullableString(raw.attribution),
      });
    case "timeline":
      return demoteInvalid({
        ...base,
        layout: "timeline",
        title: clampText(
          asString(raw.title, "Timeline"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        events: normalizeEvents(raw.events, clamp),
      });
    case "prompt":
      return demoteInvalid({
        ...base,
        layout: "prompt",
        question: clampText(
          asString(raw.question),
          LEDE_WORDS,
          LEDE_CHARS,
          clamp,
        ),
        hint: (() => {
          const hint = asNullableString(raw.hint);
          return hint
            ? clampText(hint, POINT_WORDS, POINT_CHARS, clamp)
            : null;
        })(),
      });
    case "do_now": {
      const timeRaw = raw.timeSec;
      let timeSec: number | null = null;
      if (typeof timeRaw === "number" && Number.isFinite(timeRaw) && timeRaw > 0) {
        timeSec = Math.min(600, Math.floor(timeRaw));
      }
      return demoteInvalid({
        ...base,
        layout: "do_now",
        prompt: clampText(asString(raw.prompt), LEDE_WORDS, LEDE_CHARS, clamp),
        timeSec,
      });
    }
    default: {
      // Unknown layout → concept
      return {
        ...base,
        layout: "concept",
        title: clampText(
          asString(raw.title, "Concept"),
          TITLE_WORDS,
          TITLE_CHARS,
          clamp,
        ),
        points: clampList(
          asStringArray(raw.points ?? raw.bullets),
          MAX_CONCEPT_POINTS,
          POINT_WORDS,
          POINT_CHARS,
          clamp,
        ),
      };
    }
  }
};

/** Filmstrip / layout-switch label that never blanks on title-less slides. */
export const slideLabel = (slide: TeachingSlide): string => {
  if ("title" in slide && typeof slide.title === "string" && slide.title.trim()) {
    return slide.title.trim();
  }
  switch (slide.layout) {
    case "statement":
      return slide.sentence?.trim() || slide.formula?.trim() || "Statement";
    case "definition":
      return slide.term.trim() || "Definition";
    case "quote":
      return slide.quote.trim() || "Quote";
    case "prompt":
      return slide.question.trim() || "Discussion";
    case "do_now":
      return slide.prompt.trim() || "Do now";
    case "interactive":
      return slide.title.trim() || "Material";
    default:
      return "Slide";
  }
};

export const slideLayoutLabel = (layout: SlideLayout | string): string => {
  if (layout === "interactive") return "Material";
  return SLIDE_LAYOUT_LABELS[layout as SlideLayout] ?? "Concept";
};

export const isLegacySlidePayload = (value: unknown): boolean => {
  if (!Array.isArray(value)) return false;
  return value.some((item) => {
    const raw = asRecord(item);
    return typeof raw.kind === "string" && typeof raw.layout !== "string";
  });
};

export const createBlankSlide = (
  layout: SlideLayout = "concept",
  id = `slide-${Date.now()}`,
): TeachingSlide => {
  const base = {
    id,
    lessonNumber: 1,
    pageRef: null as string | null,
    speakerNotes: "",
    source: "teacher" as const,
  };
  switch (layout) {
    case "title":
      return { ...base, layout, kicker: "", title: "Lesson title", lede: "" };
    case "steps":
      return {
        ...base,
        layout,
        title: "Worked example",
        steps: ["Step one"],
        formula: null,
      };
    case "compare":
      return {
        ...base,
        layout,
        title: "Compare",
        left: { label: "A", points: [] },
        right: { label: "B", points: [] },
      };
    case "statement":
      return {
        ...base,
        layout,
        sentence: "One idea students should remember",
        formula: null,
      };
    case "figure":
      return {
        ...base,
        layout,
        title: "Figure",
        imageUrl: "",
        caption: "",
      };
    case "objectives":
      return {
        ...base,
        layout,
        title: "Learning objectives",
        items: ["Students will be able to…"],
      };
    case "definition":
      return {
        ...base,
        layout,
        term: "Term",
        definition: "Short definition",
        example: null,
      };
    case "quote":
      return {
        ...base,
        layout,
        quote: "A key sentence from the unit",
        attribution: null,
      };
    case "timeline":
      return {
        ...base,
        layout,
        title: "Timeline",
        events: [{ label: "1", detail: "First event" }],
      };
    case "prompt":
      return {
        ...base,
        layout,
        question: "What do you notice?",
        hint: null,
      };
    case "do_now":
      return {
        ...base,
        layout,
        prompt: "Answer in your notebook",
        timeSec: 180,
      };
    case "concept":
    default:
      return {
        ...base,
        layout: "concept",
        title: "Custom teaching slide",
        points: ["Key point for your class"],
      };
  }
};

export const convertSlideLayout = (
  slide: TeachingSlide,
  nextLayout: SlideLayout,
): TeachingSlide => {
  const label = slideLabel(slide);
  const notes = slide.speakerNotes;
  const base = {
    id: slide.id,
    lessonNumber: slide.lessonNumber,
    pageRef: slide.pageRef,
    speakerNotes: notes,
  };

  const existingPoints =
    slide.layout === "concept"
      ? slide.points
      : slide.layout === "steps"
        ? slide.steps
        : slide.layout === "objectives"
          ? slide.items
          : slide.layout === "timeline"
            ? slide.events.map((event) => event.detail || event.label)
            : slide.layout === "compare"
              ? [...slide.left.points, ...slide.right.points]
              : [];

  switch (nextLayout) {
    case "title":
      return {
        ...base,
        layout: "title",
        kicker: slide.pageRef ?? "",
        title: label,
        lede:
          slide.layout === "statement"
            ? slide.sentence ?? ""
            : existingPoints[0] ?? "",
      };
    case "concept":
      return {
        ...base,
        layout: "concept",
        title: label,
        points:
          existingPoints.length > 0
            ? existingPoints.slice(0, MAX_CONCEPT_POINTS)
            : slide.layout === "statement" && slide.sentence
              ? [slide.sentence]
              : [],
      };
    case "steps":
      return {
        ...base,
        layout: "steps",
        title: label,
        steps:
          existingPoints.length > 0
            ? existingPoints.slice(0, MAX_STEPS)
            : ["Step one"],
        formula:
          slide.layout === "steps" || slide.layout === "statement"
            ? slide.formula
            : null,
      };
    case "compare":
      return {
        ...base,
        layout: "compare",
        title: label,
        left: {
          label: "A",
          points: existingPoints.slice(0, MAX_COMPARE_POINTS),
        },
        right: {
          label: "B",
          points: existingPoints.slice(MAX_COMPARE_POINTS, MAX_COMPARE_POINTS * 2),
        },
      };
    case "statement":
      return {
        ...base,
        layout: "statement",
        sentence: label,
        formula:
          slide.layout === "steps" || slide.layout === "statement"
            ? slide.formula
            : null,
      };
    case "figure":
      return {
        ...base,
        layout: "figure",
        title: label,
        imageUrl: slide.layout === "figure" ? slide.imageUrl : "",
        caption: slide.layout === "figure" ? slide.caption : "",
      };
    case "objectives":
      return {
        ...base,
        layout: "objectives",
        title: label,
        items:
          existingPoints.length > 0
            ? existingPoints.slice(0, MAX_OBJECTIVES)
            : ["Students will be able to…"],
      };
    case "definition":
      return {
        ...base,
        layout: "definition",
        term: label,
        definition:
          slide.layout === "definition"
            ? slide.definition
            : existingPoints[0] ?? "Short definition",
        example: slide.layout === "definition" ? slide.example : null,
      };
    case "quote":
      return {
        ...base,
        layout: "quote",
        quote:
          slide.layout === "quote"
            ? slide.quote
            : slide.layout === "statement"
              ? slide.sentence ?? label
              : label,
        attribution: slide.layout === "quote" ? slide.attribution : null,
      };
    case "timeline":
      return {
        ...base,
        layout: "timeline",
        title: label,
        events:
          slide.layout === "timeline"
            ? slide.events
            : existingPoints.slice(0, MAX_TIMELINE).map((detail, index) => ({
                label: String(index + 1),
                detail,
              })),
      };
    case "prompt":
      return {
        ...base,
        layout: "prompt",
        question:
          slide.layout === "prompt"
            ? slide.question
            : slide.layout === "do_now"
              ? slide.prompt
              : label,
        hint: slide.layout === "prompt" ? slide.hint : null,
      };
    case "do_now":
      return {
        ...base,
        layout: "do_now",
        prompt:
          slide.layout === "do_now"
            ? slide.prompt
            : slide.layout === "prompt"
              ? slide.question
              : label,
        timeSec: slide.layout === "do_now" ? slide.timeSec : 180,
      };
  }
};

export const normalizeSlide = (
  rawValue: unknown,
  options: NormalizeSlideOptions = {},
): TeachingSlide | null => {
  const raw = asRecord(rawValue);
  if (Object.keys(raw).length === 0) return null;
  return parseLayout(raw, options);
};

const forceTitleSlide = (
  slide: TeachingSlide,
  lessonTitle: string,
): TitleSlide => {
  if (slide.layout === "title") return slide;
  return {
    id: slide.id,
    lessonNumber: slide.lessonNumber,
    pageRef: slide.pageRef,
    speakerNotes: slide.speakerNotes,
    layout: "title",
    kicker: slide.pageRef ?? "",
    title: lessonTitle || slideLabel(slide),
    lede:
      slide.layout === "concept"
        ? slide.points[0] ?? ""
        : slide.layout === "statement"
          ? slide.sentence ?? ""
          : "",
  };
};

const forceStatementSlide = (slide: TeachingSlide): StatementSlide => {
  if (slide.layout === "statement") return slide;
  return {
    id: slide.id,
    lessonNumber: slide.lessonNumber,
    pageRef: slide.pageRef,
    speakerNotes: slide.speakerNotes,
    layout: "statement",
    sentence: slideLabel(slide),
    formula:
      slide.layout === "steps" ? slide.formula : null,
  };
};

const diversifyNeighbors = (slides: TeachingSlide[]): TeachingSlide[] => {
  if (slides.length < 2) return slides;
  const next = [...slides];
  for (let i = 1; i < next.length; i += 1) {
    const prev = next[i - 1]!;
    const cur = next[i]!;
    if (prev.layout === cur.layout && cur.layout !== "steps") {
      next[i] =
        cur.layout === "statement"
          ? demoteToConcept(cur, slideLabel(cur), [])
          : forceStatementSlide(cur);
    }
  }
  return next;
};

export const normalizeDeck = (
  rawSlides: unknown[],
  options: NormalizeDeckOptions = {},
): TeachingSlide[] => {
  const clamp = options.clampCopy !== false;
  const slideOpts: NormalizeSlideOptions = {
    ...options,
    clampCopy: clamp,
  };

  const normalized = rawSlides
    .map((item) => normalizeSlide(item, slideOpts))
    .filter((item): item is TeachingSlide => item !== null);
  const bankSlides = normalized.filter(
    (slide): slide is InteractiveSlide => slide.layout === "interactive",
  );
  let slides: TeachingSlide[] = normalized.filter(
    (slide) => slide.layout !== "interactive",
  );

  const count = options.slideCount;
  if (typeof count === "number" && count > 0) {
    slides = slides.slice(0, count);
  }

  if (slides.length === 0) return bankSlides;

  const lessonTitle = options.lessonTitle ?? "Lesson";
  slides[0] = forceTitleSlide(slides[0]!, lessonTitle);

  if (slides.length > 1) {
    slides[slides.length - 1] = forceStatementSlide(slides[slides.length - 1]!);
  }

  slides = diversifyNeighbors(slides);

  if (bankSlides.length > 0) {
    const insertAt = slides.length > 0 ? 1 : 0;
    slides.splice(insertAt, 0, ...bankSlides);
  }

  const assets = options.includeAsSlideAssets ?? [];
  for (const asset of assets) {
    if (!asset.url) continue;
    slides.push({
      id: `slide-asset-${asset.id}`,
      layout: "figure",
      lessonNumber: 1,
      pageRef: null,
      speakerNotes: "Explain this uploaded visual before advancing.",
      title: asset.name.replace(/\.[^.]+$/, "") || "Upload",
      imageUrl: asset.url,
      caption: asset.name,
    });
  }

  return slides;
};

export const buildFigureAllowlist = (
  figures: Array<{
    id?: string;
    url: string;
    caption?: string | null;
    description?: string | null;
    pageLabel?: string | null;
  }>,
): Record<string, SlideFigureAllowlistItem> => {
  const map: Record<string, SlideFigureAllowlistItem> = {};
  figures.forEach((fig, index) => {
    const id = `fig-${index + 1}`;
    map[id] = {
      id: fig.id ?? id,
      url: fig.url,
      caption: fig.caption ?? fig.description ?? `Figure ${index + 1}`,
      description: fig.description,
      pageLabel: fig.pageLabel,
    };
  });
  return map;
};
