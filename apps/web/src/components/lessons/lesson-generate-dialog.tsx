"use client";

import { Button, Notice, fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AdminDialog } from "@/components/admin-dialog";
import {
  LESSON_MODELS_ENDPOINT,
  providerLabel,
  PROVIDERS,
} from "@/lib/extraction-model";
import type {
  ExtractionModelResponse,
  ModelOption,
  ProviderId,
} from "@/lib/extraction-model";
import { RETRY_INSTRUCTION_MAX } from "@/lib/retry-instruction";

export type LessonGenerateMode =
  | "plan"
  | "regenerate-plan"
  | "materials"
  | "regenerate-materials";

export interface LessonGenerateChoice {
  model: string;
  instruction: string;
}

interface LessonGenerateDialogProps {
  mode: LessonGenerateMode;
  busy: boolean;
  onClose: () => void;
  onConfirm: (choice: LessonGenerateChoice) => void;
}

const groupsFor = (
  options: ModelOption[],
): Array<{ provider: ProviderId; options: ModelOption[] }> =>
  PROVIDERS.flatMap((provider) => {
    const group = options.filter((option) => option.provider === provider);
    return group.length === 0 ? [] : [{ provider, options: group }];
  });

const copyFor = (
  mode: LessonGenerateMode,
  busy: boolean,
): { title: string; description: string; confirmLabel: string } => {
  switch (mode) {
    case "plan":
      return {
        title: "Generate lesson plan",
        description:
          "Choose the model for this plan. An optional note steers tone, pacing, or emphasis.",
        confirmLabel: busy ? "Queuing…" : "Generate plan",
      };
    case "regenerate-plan":
      return {
        title: "Regenerate lesson plan",
        description:
          "A new plan will replace the current draft when generation finishes. Add a note to correct what the last draft missed.",
        confirmLabel: busy ? "Queuing…" : "Regenerate plan",
      };
    case "materials":
      return {
        title: "Generate materials",
        description:
          "Choose the model for slides and quiz. An optional note steers emphasis for this build.",
        confirmLabel: busy ? "Queuing…" : "Generate materials",
      };
    case "regenerate-materials":
      return {
        title: "Regenerate materials",
        description:
          "New slides and quiz will replace the current studio when generation finishes. Add a note to correct what the last build missed.",
        confirmLabel: busy ? "Queuing…" : "Regenerate materials",
      };
  }
};

type LoadState = "loading" | "ready" | "failed";

/** Model and optional revision note for plan or materials generation. */
export const LessonGenerateDialog = ({
  mode,
  busy,
  onClose,
  onConfirm,
}: LessonGenerateDialogProps): ReactElement => {
  const [load, setLoad] = useState<LoadState>("loading");
  const [options, setOptions] = useState<ModelOption[]>([]);
  const [listed, setListed] = useState(true);
  const [model, setModel] = useState("");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(LESSON_MODELS_ENDPOINT, {
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) {
          if (!cancelled) setLoad("failed");
          return;
        }
        const data = (await response.json()) as ExtractionModelResponse;
        if (cancelled) return;
        setOptions(data.options);
        setListed(data.listed);
        setModel(data.model ?? "");
        setLoad("ready");
      } catch {
        if (!cancelled) setLoad("failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const { title, description, confirmLabel } = copyFor(mode, busy);

  const submit = (): void => {
    if (busy) return;
    if (!model) {
      setError("Choose a model");
      return;
    }
    setError(null);
    onConfirm({ model, instruction: instruction.trim() });
  };

  return (
    <AdminDialog
      titleId="lesson-generate-title"
      title={title}
      description={description}
      maxWidth="lg"
      busy={busy}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-hairline)] px-4 py-3">
          <Button
            type="button"
            disabled={busy || load !== "ready" || !model}
            onClick={submit}
          >
            {confirmLabel}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 px-4 py-4">
        {load === "failed" ? (
          <Notice tone="error">
            The model list could not be loaded. Close and try again.
          </Notice>
        ) : (
          <>
            <label className="block text-sm">
              <span className="font-medium">Model</span>
              <select
                className={`${fieldClass} mt-1.5 font-mono`}
                value={model}
                disabled={busy || load === "loading"}
                required
                onChange={(event) => {
                  setModel(event.target.value);
                  setError(null);
                }}
              >
                {load === "loading" ? (
                  <option value="">Loading…</option>
                ) : (
                  <option value="" disabled>
                    Choose a model
                  </option>
                )}
                {groupsFor(options).map((group) => (
                  <optgroup
                    key={group.provider}
                    label={providerLabel(group.provider)}
                  >
                    {group.options.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {load === "ready" && !listed ? (
              <Notice>
                Google&apos;s model list could not be loaded, so only a few known
                models are shown.
              </Notice>
            ) : null}
            <label className="block text-sm">
              <span className="font-medium">Revision note</span>
              <textarea
                className={`${fieldClass} mt-1.5 min-h-[4.5rem] resize-y`}
                value={instruction}
                maxLength={RETRY_INSTRUCTION_MAX}
                disabled={busy}
                placeholder="Optional — e.g. shorter warm-up, more practice, emphasize page 42…"
                onChange={(event) => setInstruction(event.target.value)}
              />
              <span className="mt-1 block font-mono text-xs tabular-nums text-[var(--text-secondary)]">
                {instruction.length}/{RETRY_INSTRUCTION_MAX}
              </span>
            </label>
          </>
        )}
        {error ? <Notice tone="error">{error}</Notice> : null}
      </div>
    </AdminDialog>
  );
};
