import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { isModelId } from "@/lib/extraction-model";
import { getMaterialBundle } from "@/lib/materials/store";
import { enqueueMaterialJob, readBundleSource } from "@/lib/materials/jobs";
import { buildWidgetPrompt } from "@/lib/materials/widget-prompt";
import {
  isWidgetStyle,
  isWidgetTemplate,
  WIDGET_NOTE_MAX,
  WIDGET_PROMPT_MAX,
  type WidgetStyleId,
  type WidgetTemplateKind,
} from "@/lib/materials/widget-options";

interface WidgetJobBody {
  model?: unknown;
  prompt?: unknown;
  kind?: unknown;
  language?: unknown;
  grade?: unknown;
  topics?: unknown;
  style?: unknown;
  styleNote?: unknown;
  instruction?: unknown;
  materialId?: unknown;
  markup?: unknown;
  script?: unknown;
}

const asText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

const parseGrade = (value: unknown): number | null | { error: string } => {
  if (typeof value === "number" && Number.isInteger(value)) {
    if (value < 1 || value > 12) return { error: "Grade must be from 1 to 12" };
    return value;
  }
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 12) {
    return { error: "Grade must be from 1 to 12" };
  }
  return parsed;
};

const parseTopics = (value: unknown): string[] => {
  const raw = Array.isArray(value)
    ? value.map((item) => String(item))
    : typeof value === "string"
      ? value.split(",")
      : [];
  return raw.map((item) => item.trim()).filter((item) => item.length > 0);
};

export const POST = async (request: Request): Promise<NextResponse> => {
  const authPromise = requireAdmin(request);
  const bodyPromise = request.json() as Promise<WidgetJobBody>;
  const denied = await authPromise;
  if (denied) return denied;
  const body = await bodyPromise;

  const model = asText(body.model);
  const kind = asText(body.kind);
  const language = asText(body.language);
  const style = asText(body.style);
  const prompt = asText(body.prompt);
  const instruction = asText(body.instruction);
  const styleNote = asText(body.styleNote).slice(0, WIDGET_NOTE_MAX);
  const materialId = asText(body.materialId);
  let markup = asText(body.markup);
  let script = asText(body.script);

  if (!isModelId(model)) {
    return NextResponse.json({ error: "Choose a model" }, { status: 400 });
  }
  if (prompt.length > WIDGET_PROMPT_MAX || instruction.length > WIDGET_PROMPT_MAX) {
    return NextResponse.json({ error: "That note is too long" }, { status: 400 });
  }
  const revising = instruction.length > 0;
  if (revising) {
    if (!isWidgetTemplate(kind)) {
      return NextResponse.json(
        { error: "3D models stay an upload. Choose a template the generator can build." },
        { status: 400 },
      );
    }
    if (language !== "ky" && language !== "ru" && language !== "en") {
      return NextResponse.json({ error: "Language must be ky, ru, or en" }, { status: 400 });
    }
    if (!isWidgetStyle(style)) {
      return NextResponse.json({ error: "Choose a style" }, { status: 400 });
    }
  }

  const grade = parseGrade(body.grade);
  if (grade && typeof grade === "object") {
    return NextResponse.json({ error: grade.error }, { status: 400 });
  }

  if (instruction) {
    if (!markup || !script) {
      if (!materialId) {
        return NextResponse.json(
          { error: "Edit with AI needs a widget to revise" },
          { status: 400 },
        );
      }
      const bundle = await getMaterialBundle(materialId);
      if (!bundle?.storagePrefix) {
        return NextResponse.json(
          { error: "This material has no bundle to edit" },
          { status: 400 },
        );
      }
      const source = await readBundleSource(bundle.storagePrefix);
      if ("error" in source) {
        return NextResponse.json({ error: source.error }, { status: 400 });
      }
      markup = source.markup;
      script = source.script;
    }
  } else if (!prompt) {
    return NextResponse.json({ error: "Write a prompt" }, { status: 400 });
  }

  const template = revising && isWidgetTemplate(kind) ? (kind as WidgetTemplateKind) : null;
  const paint = revising && isWidgetStyle(style) ? (style as WidgetStyleId) : null;
  const spoken =
    revising && (language === "ky" || language === "ru" || language === "en")
      ? language
      : null;
  const jobPrompt = buildWidgetPrompt({
    prompt,
    kind: template,
    language: spoken,
    grade: typeof grade === "number" ? grade : null,
    topics: parseTopics(body.topics),
    style: paint,
    styleNote,
    instruction,
    markup,
    script,
  });

  try {
    const id = await enqueueMaterialJob({
      model,
      prompt: jobPrompt,
      // The row needs a value before the model answers. The result replaces it.
      style: paint ?? "classroom",
      language: spoken ?? "en",
    });
    return NextResponse.json({ id, mode: instruction ? "edit" : "generate" }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not queue the widget";
    return NextResponse.json({ error: message }, { status: 400 });
  }
};
