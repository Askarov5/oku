import type { TeachingMaterialKind } from "./types";

export const WIDGET_STYLE_IDS = ["classroom", "lab"] as const;

export type WidgetStyleId = (typeof WIDGET_STYLE_IDS)[number];

export const WIDGET_STYLE_LABELS: Record<WidgetStyleId, string> = {
  classroom: "Classroom",
  lab: "Lab",
};

export const WIDGET_SOURCE_MAX_BYTES = 150 * 1024;

export const WIDGET_PROMPT_MAX = 4000;

export const WIDGET_NOTE_MAX = 200;

/** Kinds a text model can emit as one relative script. 3D stays an upload. */
export const WIDGET_TEMPLATE_KINDS = [
  "simulation",
  "diagram",
  "animation",
  "game",
] as const satisfies readonly TeachingMaterialKind[];

export type WidgetTemplateKind = (typeof WIDGET_TEMPLATE_KINDS)[number];

export const isWidgetStyle = (value: string): value is WidgetStyleId =>
  (WIDGET_STYLE_IDS as readonly string[]).includes(value);

export const isWidgetTemplate = (value: string): value is WidgetTemplateKind =>
  (WIDGET_TEMPLATE_KINDS as readonly string[]).includes(value);

const SHARED_RULES = [
  "box-sizing:border-box",
  "body{margin:0;min-height:100vh;font-family:system-ui,sans-serif;background:var(--field);color:var(--ink)}",
  "main{padding:16px;display:grid;gap:12px}",
  "button,input,label{font:inherit;color:inherit}",
  "button{background:var(--accent);color:var(--surface);border:0;border-radius:4px;padding:8px 12px}",
  "output,p{margin:0}",
].join("");

const STYLE_ROOT: Record<WidgetStyleId, string> = {
  classroom:
    "--field:#F5F1E8;--ink:#1F2937;--accent:#C84B31;--surface:#FFFDF9;",
  lab: "--field:#12161C;--ink:#F5F1E8;--accent:#E05D44;--surface:#1A2029;",
};

/** Server-owned paint. The model does not copy this block. */
export const widgetStyleCss = (style: WidgetStyleId): string =>
  `:root{${STYLE_ROOT[style]}}${SHARED_RULES}`;

export const TEMPLATE_RULES: Record<WidgetTemplateKind, string> = {
  simulation:
    "One stage, one or two sliders, a live number, and a reset button. Changing an input updates the number. No animation loop.",
  diagram:
    "A labeled SVG. Clicking a part reveals one sentence. Listeners live in the script, not on the markup. No animation loop.",
  animation:
    "Play and pause. One idea over a few seconds. No student inputs besides those two buttons.",
  game: "One action, a score, and a clear stop. No engine and no external file.",
};

export const posterColor = (
  style: WidgetStyleId,
): { r: number; g: number; b: number } =>
  style === "lab"
    ? { r: 0x12, g: 0x16, b: 0x1c }
    : { r: 0xf5, g: 0xf1, b: 0xe8 };
