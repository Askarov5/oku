import { getEnv } from "@/lib/env";
import { isRunnableModel } from "@/lib/extraction-model";
import type { ProviderKeys } from "@/lib/extraction-model";
import { RETRY_INSTRUCTION_MAX } from "@/lib/retry-instruction";

export interface GenerationOptions {
  model: string | null;
  instruction: string | null;
}

export interface GenerationOptionsError {
  error: string;
  status: number;
}

/** Parse optional model + revision note from a generation request body. */
export const parseGenerationOptions = (
  body: { model?: unknown; instruction?: unknown } | null,
): GenerationOptions | GenerationOptionsError => {
  const env = getEnv();
  const keys: ProviderKeys = {
    gemini: env.geminiApiKey,
    openai: env.openaiApiKey,
    anthropic: env.anthropicApiKey,
  };

  let model: string | null = null;
  if (typeof body?.model === "string" && body.model.trim()) {
    if (!isRunnableModel(body.model, keys)) {
      return {
        error:
          "Choose a model, for example gemini/gemini-3.6-flash. Other providers appear after their API key is set.",
        status: 400,
      };
    }
    model = body.model;
  }

  let instruction: string | null = null;
  if (typeof body?.instruction === "string") {
    const trimmed = body.instruction.trim();
    if (trimmed.length > RETRY_INSTRUCTION_MAX) {
      return {
        error: `instruction must be ${RETRY_INSTRUCTION_MAX} characters or fewer`,
        status: 400,
      };
    }
    instruction = trimmed || null;
  }

  return { model, instruction };
};

export const isGenerationOptionsError = (
  value: GenerationOptions | GenerationOptionsError,
): value is GenerationOptionsError => "status" in value;
