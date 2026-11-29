"use client";

import { Button, Notice, fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  countTeacherQuestions,
  countTeacherSlides,
  defaultMaterialsRegenerateOptions,
  type MaterialsRegenerateOptions,
} from "@/lib/materials-regenerate";
import type { LessonWorkspace } from "@/lib/lesson-studio";
import {
  DELIVERABLE_COUNT_MAX,
  DELIVERABLE_COUNT_MIN,
} from "@/lib/lesson-studio";
import { RETRY_INSTRUCTION_MAX } from "@/lib/retry-instruction";

export type LessonGenerateMode =
  | "plan"
  | "regenerate-plan"
  | "materials"
  | "regenerate-materials";

export interface LessonGenerateChoice {
  model: string;
  instruction: string;
  materialsOptions?: MaterialsRegenerateOptions;
}

interface LessonGenerateDialogProps {
  mode: LessonGenerateMode;
  busy: boolean;
  /** Model last used on this lesson; preferred over the global default. */
  initialModel?: string | null;
  /** Needed for regenerate-materials counts and context. */
  workspace?: LessonWorkspace | null;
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
          "Choose what to rebuild. Teacher-added slides and questions stay unless you ask to replace them.",
        confirmLabel: busy ? "Queuing…" : "Regenerate materials",
      };
  }
};

type LoadState = "loading" | "ready" | "failed";

const clampCount = (value: number): number =>
  Math.min(
    DELIVERABLE_COUNT_MAX,
    Math.max(DELIVERABLE_COUNT_MIN, Math.round(value) || DELIVERABLE_COUNT_MIN),
  );

/** Model and optional revision note for plan or materials generation. */
export const LessonGenerateDialog = ({
  mode,
  busy,
  initialModel = null,
  workspace = null,
  onClose,
  onConfirm,
}: LessonGenerateDialogProps): ReactElement => {
  const [load, setLoad] = useState<LoadState>("loading");
  const [options, setOptions] = useState<ModelOption[]>([]);
  const [listed, setListed] = useState(true);
  const [model, setModel] = useState("");
  const [instruction, setInstruction] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [materialsOptions, setMaterialsOptions] =
    useState<MaterialsRegenerateOptions | null>(() =>
      mode === "regenerate-materials" && workspace
        ? defaultMaterialsRegenerateOptions(workspace)
        : null,
    );

  // Re-init only when the dialog mode or lesson changes — not on every
  // workspace object refresh (autosave/poll), which would wipe the counts.
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const workspaceId = workspace?.id ?? null;
  useEffect(() => {
    const current = workspaceRef.current;
    if (mode === "regenerate-materials" && current) {
      setMaterialsOptions(defaultMaterialsRegenerateOptions(current));
      return;
    }
    setMaterialsOptions(null);
  }, [mode, workspaceId]);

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
        const preferred =
          initialModel &&
          data.options.some((option) => option.id === initialModel)
            ? initialModel
            : (data.model ?? "");
        setModel(preferred);
        setLoad("ready");
      } catch {
        if (!cancelled) setLoad("failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialModel]);

  const { title, description, confirmLabel } = copyFor(mode, busy);

  const contextLine = useMemo(() => {
    if (mode !== "regenerate-materials" || !workspace || !materialsOptions) {
      return null;
    }
    const teacherSlides = countTeacherSlides(workspace.slides);
    const teacherQs = countTeacherQuestions(workspace.questions);
    const teacherHw = countTeacherQuestions(workspace.homework);
    const parts: string[] = [];
    if (materialsOptions.rebuildSlides) {
      parts.push(
        teacherSlides > 0 && !materialsOptions.replaceTeacherEdits
          ? `${materialsOptions.slideCount} new slides · keep ${teacherSlides} of yours`
          : `${materialsOptions.slideCount} slides`,
      );
    }
    if (materialsOptions.rebuildQuiz) {
      parts.push(
        teacherQs > 0 && !materialsOptions.replaceTeacherEdits
          ? `${materialsOptions.quizCount} new quiz Qs · keep ${teacherQs}`
          : `${materialsOptions.quizCount} quiz Qs`,
      );
    }
    if (materialsOptions.rebuildHomework) {
      parts.push(
        teacherHw > 0 && !materialsOptions.replaceTeacherEdits
          ? `${materialsOptions.homeworkCount} new homework · keep ${teacherHw}`
          : `${materialsOptions.homeworkCount} homework`,
      );
    }
    if (parts.length === 0) return "Pick at least one section to rebuild.";
    return parts.join(" · ");
  }, [materialsOptions, mode, workspace]);

  const submit = (): void => {
    if (busy) return;
    if (!model) {
      setError("Choose a model");
      return;
    }
    if (
      mode === "regenerate-materials" &&
      materialsOptions &&
      !materialsOptions.rebuildSlides &&
      !materialsOptions.rebuildQuiz &&
      !materialsOptions.rebuildHomework
    ) {
      setError("Pick at least one section to rebuild");
      return;
    }
    setError(null);
    onConfirm({
      model,
      instruction: instruction.trim(),
      ...(mode === "regenerate-materials" && materialsOptions
        ? { materialsOptions }
        : {}),
    });
  };

  const patchMaterials = (patch: Partial<MaterialsRegenerateOptions>): void => {
    setMaterialsOptions((prev) => (prev ? { ...prev, ...patch } : prev));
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

            {mode === "regenerate-materials" && materialsOptions ? (
              <div className="flex flex-col gap-3 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] p-3">
                <p className="text-sm font-medium">Rebuild</p>
                <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={materialsOptions.rebuildSlides}
                      disabled={busy}
                      onChange={(event) =>
                        patchMaterials({ rebuildSlides: event.target.checked })
                      }
                      className="size-5 shrink-0 rounded-[var(--rounded-xs)]"
                    />
                    Slides
                  </span>
                  <input
                    type="number"
                    min={DELIVERABLE_COUNT_MIN}
                    max={DELIVERABLE_COUNT_MAX}
                    aria-label="Number of teaching slides"
                    disabled={busy || !materialsOptions.rebuildSlides}
                    value={materialsOptions.slideCount}
                    onChange={(event) =>
                      patchMaterials({
                        slideCount: clampCount(Number(event.target.value)),
                      })
                    }
                    className="w-16 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1.5 text-right font-[family-name:var(--font-mono)] text-xs tabular-nums"
                  />
                </label>
                <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={materialsOptions.rebuildQuiz}
                      disabled={busy}
                      onChange={(event) =>
                        patchMaterials({ rebuildQuiz: event.target.checked })
                      }
                      className="size-5 shrink-0 rounded-[var(--rounded-xs)]"
                    />
                    Quiz
                  </span>
                  <input
                    type="number"
                    min={DELIVERABLE_COUNT_MIN}
                    max={DELIVERABLE_COUNT_MAX}
                    aria-label="Number of quiz questions"
                    disabled={busy || !materialsOptions.rebuildQuiz}
                    value={materialsOptions.quizCount}
                    onChange={(event) =>
                      patchMaterials({
                        quizCount: clampCount(Number(event.target.value)),
                      })
                    }
                    className="w-16 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1.5 text-right font-[family-name:var(--font-mono)] text-xs tabular-nums"
                  />
                </label>
                <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={materialsOptions.rebuildHomework}
                      disabled={busy}
                      onChange={(event) =>
                        patchMaterials({
                          rebuildHomework: event.target.checked,
                        })
                      }
                      className="size-5 shrink-0 rounded-[var(--rounded-xs)]"
                    />
                    Homework
                  </span>
                  <input
                    type="number"
                    min={DELIVERABLE_COUNT_MIN}
                    max={DELIVERABLE_COUNT_MAX}
                    aria-label="Number of homework practices"
                    disabled={busy || !materialsOptions.rebuildHomework}
                    value={materialsOptions.homeworkCount}
                    onChange={(event) =>
                      patchMaterials({
                        homeworkCount: clampCount(Number(event.target.value)),
                      })
                    }
                    className="w-16 rounded-[var(--rounded-xs)] border border-[var(--border-control)] bg-[var(--bg-canvas)] px-2 py-1.5 text-right font-[family-name:var(--font-mono)] text-xs tabular-nums"
                  />
                </label>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={materialsOptions.replaceTeacherEdits}
                    disabled={busy}
                    onChange={(event) =>
                      patchMaterials({
                        replaceTeacherEdits: event.target.checked,
                      })
                    }
                    className="size-5 shrink-0 rounded-[var(--rounded-xs)]"
                  />
                  Replace what I added or edited
                </label>
                {contextLine ? (
                  <p className="font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)]">
                    {contextLine}
                  </p>
                ) : null}
              </div>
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
