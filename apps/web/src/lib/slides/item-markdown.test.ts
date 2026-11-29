import { describe, expect, it } from "vitest";
import {
  slideItemsToMarkdown,
  slideMarkdownToItems,
} from "./item-markdown";

describe("slideItemsToMarkdown", () => {
  it("passes through a single markdown document", () => {
    expect(slideItemsToMarkdown(["- one\n- two"])).toBe("- one\n- two");
  });

  it("formats plain AI points as a bullet list", () => {
    expect(slideItemsToMarkdown(["Alpha", "Beta"], "bullet")).toBe(
      "- Alpha\n- Beta",
    );
  });

  it("formats plain steps as an ordered list", () => {
    expect(slideItemsToMarkdown(["Warm up", "Practice"], "ordered")).toBe(
      "1. Warm up\n2. Practice",
    );
  });
});

describe("slideMarkdownToItems", () => {
  it("stores the editor document as one item", () => {
    expect(slideMarkdownToItems("1. First\n2. Second")).toEqual([
      "1. First\n2. Second",
    ]);
  });

  it("returns an empty array for blank markdown", () => {
    expect(slideMarkdownToItems("   ")).toEqual([]);
  });
});
