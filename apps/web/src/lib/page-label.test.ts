import { describe, expect, it } from "vitest";
import { pageStatusLabel } from "./page-label";

describe("pageStatusLabel", () => {
  it("uses the words on the book grid", () => {
    expect(pageStatusLabel("extracted")).toBe("Needs review");
    expect(pageStatusLabel("reviewed")).toBe("Reviewed");
    expect(pageStatusLabel("failed")).toBe("Failed");
    expect(pageStatusLabel("pending")).toBe("Waiting");
    expect(pageStatusLabel("stored")).toBe("Saved");
  });
});
