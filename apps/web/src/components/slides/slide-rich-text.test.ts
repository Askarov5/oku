import { describe, expect, it } from "vitest";
import { normalizeEditorMarkdown } from "./slide-rich-text";

describe("normalizeEditorMarkdown", () => {
  it("treats trailing spaces and extra blank lines as equal", () => {
    expect(normalizeEditorMarkdown("- a  \n\n\n- b\n")).toBe(
      normalizeEditorMarkdown("- a\n\n- b"),
    );
  });

  it("keeps real content differences", () => {
    expect(normalizeEditorMarkdown("- a")).not.toBe(
      normalizeEditorMarkdown("- b"),
    );
  });
});
