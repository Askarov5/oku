export type SlideLayout =
  | "title"
  | "concept"
  | "steps"
  | "compare"
  | "statement"
  | "figure"
  | "objectives"
  | "definition"
  | "quote"
  | "timeline"
  | "prompt"
  | "do_now";

export interface CompareColumn {
  label: string;
  points: string[];
}

export interface TimelineEvent {
  label: string;
  detail: string;
}

export type SlideSource = "generated" | "teacher";

interface SlideBase {
  id: string;
  lessonNumber: number;
  pageRef: string | null;
  speakerNotes: string;
  /** Who last authored this slide. Teacher edits and custom slides are kept on regenerate. */
  source?: SlideSource;
}

export interface TitleSlide extends SlideBase {
  layout: "title";
  kicker: string;
  title: string;
  lede: string;
}

export interface ConceptSlide extends SlideBase {
  layout: "concept";
  title: string;
  points: string[];
}

export interface StepsSlide extends SlideBase {
  layout: "steps";
  title: string;
  steps: string[];
  formula: string | null;
}

export interface CompareSlide extends SlideBase {
  layout: "compare";
  title: string;
  left: CompareColumn;
  right: CompareColumn;
}

export interface StatementSlide extends SlideBase {
  layout: "statement";
  sentence: string | null;
  formula: string | null;
}

export interface FigureSlide extends SlideBase {
  layout: "figure";
  title: string;
  imageUrl: string;
  caption: string;
}

export interface ObjectivesSlide extends SlideBase {
  layout: "objectives";
  title: string;
  items: string[];
}

export interface DefinitionSlide extends SlideBase {
  layout: "definition";
  term: string;
  definition: string;
  example: string | null;
}

export interface QuoteSlide extends SlideBase {
  layout: "quote";
  quote: string;
  attribution: string | null;
}

export interface TimelineSlide extends SlideBase {
  layout: "timeline";
  title: string;
  events: TimelineEvent[];
}

export interface PromptSlide extends SlideBase {
  layout: "prompt";
  question: string;
  hint: string | null;
}

export interface DoNowSlide extends SlideBase {
  layout: "do_now";
  prompt: string;
  timeSec: number | null;
}

export type MaterialPlacement = "full" | "panel";

/** A bank item pinned to one version. Not offered in the text-layout picker. */
export interface InteractiveSlide extends SlideBase {
  layout: "interactive";
  materialId: string;
  version: number;
  placement: MaterialPlacement;
  /** Lesson-local title. Empty shows the catalog name. */
  title: string;
  caption: string | null;
}

export type TeachingSlide =
  | TitleSlide
  | ConceptSlide
  | StepsSlide
  | CompareSlide
  | StatementSlide
  | FigureSlide
  | ObjectivesSlide
  | DefinitionSlide
  | QuoteSlide
  | TimelineSlide
  | PromptSlide
  | DoNowSlide
  | InteractiveSlide;

/** Allowed layouts the studio layout picker can switch between. */
export const SLIDE_LAYOUTS: readonly SlideLayout[] = [
  "title",
  "concept",
  "steps",
  "compare",
  "statement",
  "figure",
  "objectives",
  "definition",
  "quote",
  "timeline",
  "prompt",
  "do_now",
] as const;

export const SLIDE_LAYOUT_LABELS: Record<SlideLayout, string> = {
  title: "Title",
  concept: "Concept",
  steps: "Steps",
  compare: "Compare",
  statement: "Statement",
  figure: "Figure",
  objectives: "Objectives",
  definition: "Definition",
  quote: "Quote",
  timeline: "Timeline",
  prompt: "Discussion",
  do_now: "Do now",
};

export interface SlideFigureAllowlistItem {
  id: string;
  url: string;
  caption: string;
  description?: string | null;
  pageLabel?: string | null;
}

export interface NormalizeSlideOptions {
  /** Truncate long copy. Only true for model output. */
  clampCopy?: boolean;
  /** Map of fig-N ids to real URLs for figure resolution. */
  figures?: Record<string, SlideFigureAllowlistItem>;
  lessonTitle?: string;
}

export interface NormalizeDeckOptions extends NormalizeSlideOptions {
  slideCount?: number;
  /** Extra teacher-uploaded assets to append as figure slides. */
  includeAsSlideAssets?: Array<{
    id: string;
    url: string;
    name: string;
  }>;
};
