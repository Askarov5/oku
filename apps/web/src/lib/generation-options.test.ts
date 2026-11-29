import { describe, expect, it } from "vitest";
import {
  isGenerationOptionsError,
  parseGenerationOptions,
} from "./generation-options";
import { RETRY_INSTRUCTION_MAX } from "./retry-instruction";

describe("parseGenerationOptions", () => {
  it("allows omitting model and instruction", () => {
    const result = parseGenerationOptions({});
    expect(isGenerationOptionsError(result)).toBe(false);
    if (isGenerationOptionsError(result)) return;
    expect(result.model).toBeNull();
    expect(result.instruction).toBeNull();
  });

  it("accepts a runnable Gemini model and a trimmed instruction", () => {
    const result = parseGenerationOptions({
      model: "gemini/gemini-3.6-flash",
      instruction: "  Shorter warm-up  ",
    });
    expect(isGenerationOptionsError(result)).toBe(false);
    if (isGenerationOptionsError(result)) return;
    expect(result.model).toBe("gemini/gemini-3.6-flash");
    expect(result.instruction).toBe("Shorter warm-up");
  });

  it("rejects a model the catalog cannot run", () => {
    const result = parseGenerationOptions({
      model: "openai/gpt-4.1",
    });
    expect(isGenerationOptionsError(result)).toBe(true);
    if (!isGenerationOptionsError(result)) return;
    expect(result.status).toBe(400);
  });

  it("rejects an instruction that is too long", () => {
    const result = parseGenerationOptions({
      instruction: "x".repeat(RETRY_INSTRUCTION_MAX + 1),
    });
    expect(isGenerationOptionsError(result)).toBe(true);
    if (!isGenerationOptionsError(result)) return;
    expect(result.status).toBe(400);
    expect(result.error).toContain(String(RETRY_INSTRUCTION_MAX));
  });

  it("treats blank instruction as null", () => {
    const result = parseGenerationOptions({ instruction: "   " });
    expect(isGenerationOptionsError(result)).toBe(false);
    if (isGenerationOptionsError(result)) return;
    expect(result.instruction).toBeNull();
  });
});
