import { describe, expect, it } from "vitest";
import { packMaterialZip } from "./pack";
import { unpackMaterialZip } from "./zip";
import { assembleWidgetHtml } from "./widget-source";
import { buildWidgetPrompt } from "./widget-prompt";
import { TEMPLATE_RULES, type WidgetTemplateKind } from "./widget-options";
import { flatPosterPng } from "./poster";
import { packWidgetZip } from "./widget-files";

const source = {
  name: "Free kick",
  description: "Change the speed and watch the energy.",
  topics: ["speed"],
  markup: '<main><output id="readout">0</output><input id="speed" type="range"></main>',
  script:
    'const speed = document.getElementById("speed"); speed.addEventListener("input", () => {});',
};

describe("assembleWidgetHtml", () => {
  it("loads the script from a relative file and paints with system-ui", () => {
    const html = assembleWidgetHtml({
      source,
      language: "ky",
      style: "classroom",
    });
    expect(html).toContain('<script src="./app.js"></script>');
    expect(html).toContain("font-family:system-ui,sans-serif");
    expect(html).toContain('lang="ky"');
    expect(html).not.toMatch(/<script(?![^>]*\ssrc=)/);
    expect(html.match(/<script/g)).toHaveLength(1);
  });

  it("rejects an external url and an inline handler", () => {
    expect(() =>
      assembleWidgetHtml({
        source: { ...source, markup: '<img src="https://cdn.example/a.png">' },
        language: "en",
        style: "lab",
      }),
    ).toThrow(/external URL/);
    expect(() =>
      assembleWidgetHtml({
        source: { ...source, markup: '<button onclick="go()">Go</button>' },
        language: "en",
        style: "lab",
      }),
    ).toThrow(/external URL|inline handler/);
  });
});

describe("buildWidgetPrompt", () => {
  it("names every template rule and keeps a revision on the current source", () => {
    for (const [kind, rule] of Object.entries(TEMPLATE_RULES) as Array<
      [WidgetTemplateKind, string]
    >) {
      const prompt = buildWidgetPrompt({
        prompt: "Show kinetic energy.",
        kind,
        language: "en",
        grade: 9,
        topics: ["speed"],
        style: "classroom",
        styleNote: "",
        instruction: "",
        markup: "",
        script: "",
      });
      expect(prompt).toContain(rule);
    }
    const revision = buildWidgetPrompt({
      prompt: "",
      kind: "diagram",
      language: "ru",
      grade: null,
      topics: [],
      style: "lab",
      styleNote: "no gradients",
      instruction: "Add a reset",
      markup: "<main></main>",
      script: "const reset = 1;",
    });
    expect(revision).toContain(TEMPLATE_RULES.diagram);
    expect(revision).toContain("Add a reset");
    expect(revision).toContain("<main></main>");
    expect(revision).toContain("no gradients");
    expect(revision).toContain("Do not add a style block");
  });

  it("asks the model to choose a template, style, and language", () => {
    const prompt = buildWidgetPrompt({
      prompt: "Show kinetic energy.",
      kind: null,
      language: null,
      grade: null,
      topics: [],
      style: null,
      styleNote: "",
      instruction: "",
      markup: "",
      script: "",
    });
    for (const rule of Object.values(TEMPLATE_RULES)) {
      expect(prompt).toContain(rule);
    }
    expect(prompt).toContain('"kind"');
    expect(prompt).toContain("classroom");
    expect(prompt).toContain("lab");
    expect(prompt).toContain("Choose language");
  });
});

describe("packWidgetZip", () => {
  it("round-trips index.html, app.js, and a png poster", () => {
    const poster = flatPosterPng({ r: 245, g: 241, b: 232 });
    expect(poster.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    const zip = packWidgetZip({
      html: assembleWidgetHtml({ source, language: "en", style: "classroom" }),
      script: source.script,
      poster,
    });
    const unpacked = unpackMaterialZip(zip);
    expect(unpacked.posterName).toBe("poster.png");
    expect(unpacked.files.get("index.html")?.toString("utf8")).toContain(
      "./app.js",
    );
    expect(unpacked.files.get("app.js")?.toString("utf8")).toContain(
      "addEventListener",
    );
    expect(packMaterialZip([])).toBeInstanceOf(Buffer);
  });
});
