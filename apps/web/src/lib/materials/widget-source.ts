import { MATERIAL_DESCRIPTION_MAX, MATERIAL_NAME_MAX } from "./types";
import {
  WIDGET_SOURCE_MAX_BYTES,
  widgetStyleCss,
  type WidgetStyleId,
} from "./widget-options";

export interface WidgetModelSource {
  name: string;
  description: string;
  topics: string[];
  markup: string;
  script: string;
}

const UNSAFE =
  /https?:|javascript:|data:text|<script\b|<style\b|<link\b|<iframe\b|<object\b|<embed\b|<form\b|<\/(?:html|body|head)\b|<(?:html|body|head)\b|@import|\son[a-z]+\s*=/i;

const byteLength = (value: string): number =>
  new TextEncoder().encode(value).length;

/** Reject model output that would not run under the material content security policy. */
export const assertWidgetSource = (source: WidgetModelSource): void => {
  const markup = source.markup.trim();
  const script = source.script.trim();
  if (!markup) throw new Error("Widget markup is empty");
  if (!script) throw new Error("Widget script is empty");
  if (UNSAFE.test(markup) || UNSAFE.test(script)) {
    throw new Error(
      "Widget source has an external URL, an inline handler, or a document wrapper",
    );
  }
  if (byteLength(markup) + byteLength(script) > WIDGET_SOURCE_MAX_BYTES) {
    throw new Error("Widget source is too large");
  }
  const name = source.name.trim();
  const description = source.description.trim();
  if (!name || name.length > MATERIAL_NAME_MAX) {
    throw new Error("Widget name is missing or too long");
  }
  if (!description || description.length > MATERIAL_DESCRIPTION_MAX) {
    throw new Error("Widget description is missing or too long");
  }
};

const escapeText = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export interface AssembleWidgetInput {
  source: WidgetModelSource;
  language: string;
  style: WidgetStyleId;
}

/** Document shell around model markup. The script tag is always a relative file. */
export const assembleWidgetHtml = ({
  source,
  language,
  style,
}: AssembleWidgetInput): string => {
  assertWidgetSource(source);
  const lang = language === "ru" || language === "ky" ? language : "en";
  return [
    "<!DOCTYPE html>",
    `<html lang="${lang}">`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeText(source.name.trim())}</title>`,
    `<style>${widgetStyleCss(style)}</style>`,
    "</head>",
    "<body>",
    source.markup.trim(),
    '<script src="./app.js"></script>',
    "</body>",
    "</html>",
    "",
  ].join("\n");
};

/** Pull body markup and the single relative script out of a stored bundle. */
export const extractWidgetSource = (
  html: string,
  script: string,
): { markup: string; script: string } | { error: string } => {
  const scriptSrc = /<script[^>]*\ssrc=["'](\.\/[^"'?#]+)["'][^>]*>\s*<\/script>/gi;
  const sources = [...html.matchAll(scriptSrc)].map((match) => match[1] ?? "");
  if (sources.length !== 1) {
    return {
      error: "Edit with AI needs one relative script. This bundle stays upload-only.",
    };
  }
  const name = (sources[0] ?? "").replace(/^\.\//, "");
  if (!name || name.includes("/") || name.includes("..")) {
    return { error: "Edit with AI needs the script in the bundle root." };
  }
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  scriptSrc.lastIndex = 0;
  const markup = body.replace(scriptSrc, "").trim();
  if (!markup || !script.trim()) {
    return { error: "This bundle has no markup to edit." };
  }
  return { markup, script: script.trim() };
};
