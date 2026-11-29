import {
  TEMPLATE_RULES,
  WIDGET_NOTE_MAX,
  WIDGET_PROMPT_MAX,
  type WidgetStyleId,
  type WidgetTemplateKind,
} from "./widget-options";

export interface WidgetPromptInput {
  prompt: string;
  /** Null on a first generate: the model chooses the template. */
  kind: WidgetTemplateKind | null;
  /** Null on a first generate: the model chooses ky, ru, or en. */
  language: string | null;
  grade: number | null;
  topics: string[];
  /** Null on a first generate: the model chooses classroom or lab. */
  style: WidgetStyleId | null;
  styleNote: string;
  instruction: string;
  markup: string;
  script: string;
}

const languageName = (language: string): string => {
  if (language === "ru") return "Russian";
  if (language === "ky") return "Kyrgyz";
  return "English";
};

/** The user sentence plus the template rules. The model returns JSON, not a document. */
export const buildWidgetPrompt = (input: WidgetPromptInput): string => {
  const topics = input.topics.length > 0 ? input.topics.join(", ") : "none";
  const styleNote = input.styleNote.trim();
  const lines = [
    "You write a teaching widget for oku. Return one JSON object and nothing else.",
    'Keys: "name" (short title), "description" (one or two sentences), "topics" (array of short strings), "kind" (simulation, diagram, animation, or game), "style" (classroom or lab), "language" (ky, ru, or en), "grade" (integer 1-12, or null), "markup" (HTML for inside <body>, no document wrapper), "script" (the body of app.js, no script tag).',
    "Rules:",
    "- One idea. Words match the grade and language.",
    "- No http or https URLs, no fonts, no libraries, no form element, no inline event handlers.",
    "- Clicks and input use addEventListener in the script.",
    "- Controls work from the keyboard.",
  ];
  if (input.kind) {
    lines.push(`- Template: ${TEMPLATE_RULES[input.kind]}`);
    lines.push(`- Return kind "${input.kind}" unless the note changes the kind.`);
  } else {
    lines.push("- Choose the kind that fits the prompt:");
    for (const [kind, rule] of Object.entries(TEMPLATE_RULES)) {
      lines.push(`- ${kind}: ${rule}`);
    }
  }
  if (input.language) {
    const grade = input.grade === null ? "unspecified" : String(input.grade);
    lines.push(
      `- Language: ${languageName(input.language)}. Grade: ${grade}. Topics: ${topics}.`,
    );
  } else {
    lines.push(
      "- Choose language ky, ru, or en from the prompt. Choose grade 1-12 from the prompt, or null when it names none.",
    );
    lines.push(`- Topics already known: ${topics}.`);
  }
  if (input.style) {
    lines.push(
      `- Style id is ${input.style}. Do not add a style block. The page already paints the stage.`,
    );
  } else {
    lines.push(
      "- Choose style classroom or lab from the prompt. Do not add a style block. The page already paints the stage.",
    );
  }
  if (styleNote) {
    lines.push(`Style note: ${styleNote.slice(0, WIDGET_NOTE_MAX)}`);
  }
  if (input.instruction.trim()) {
    lines.push(
      "Revise the current widget. Change only what the note asks. Return the whole JSON object.",
      `Note: ${input.instruction.trim().slice(0, WIDGET_PROMPT_MAX)}`,
      "Current markup:",
      input.markup,
      "Current script:",
      input.script,
    );
  } else {
    lines.push(`Teacher prompt: ${input.prompt.trim().slice(0, WIDGET_PROMPT_MAX)}`);
  }
  return lines.join("\n");
};
