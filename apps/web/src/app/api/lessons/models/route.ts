import { EXTRACTION_MODEL_SETTING, appSettings } from "@oku/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import {
  catalogOptions,
  isModelId,
  withModel,
} from "@/lib/extraction-model";
import type { ExtractionModelResponse, ProviderKeys } from "@/lib/extraction-model";
import { listGeminiModels } from "@/lib/gemini-models";
import { requireUser } from "@/lib/user-session";

/** Teacher-facing model list for plan/materials generation (read-only). */
export const GET = async (request: Request): Promise<NextResponse> => {
  const auth = await requireUser(request, "teacher");
  if ("error" in auth) return auth.error;

  const [row] = await getDb()
    .select()
    .from(appSettings)
    .where(eq(appSettings.key, EXTRACTION_MODEL_SETTING))
    .limit(1);
  const model = isModelId(row?.value) ? row.value : null;

  const env = getEnv();
  const keys: ProviderKeys = {
    gemini: env.geminiApiKey,
    openai: env.openaiApiKey,
    anthropic: env.anthropicApiKey,
  };
  const listed = await listGeminiModels(keys.gemini);
  const body: ExtractionModelResponse = {
    model,
    options: withModel(catalogOptions(listed, keys), model),
    listed: listed !== null,
  };
  return NextResponse.json(body);
};
