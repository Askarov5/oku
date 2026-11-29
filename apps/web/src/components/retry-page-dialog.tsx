"use client";

import { Button, Notice, fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import { AdminDialog } from "@oku/ui/dialog";
import { ModelSelect } from "@/components/model-select";
import { EXTRACTION_MODEL_ENDPOINT } from "@/lib/extraction-model";
import type {
  ExtractionModelResponse,
  ModelOption,
} from "@/lib/extraction-model";
import { RETRY_INSTRUCTION_MAX } from "@/lib/retry-instruction";

export interface RetryPageChoice {
  model: string;
  instruction: string;
}

interface RetryPageDialogProps {
  /** Digitize for a stored page; Retry for a page already read. */
  mode: "retry" | "digitize";
  /** Reviewed pages are overwritten when this job runs. */
  replacesReviewed: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (choice: RetryPageChoice) => void;
}

type LoadState = "loading" | "ready" | "failed";

/** Model and optional note for one page read. */
export const RetryPageDialog = ({
  mode,
  replacesReviewed,
  busy,
  onClose,
  onConfirm,
}: RetryPageDialogProps): ReactElement => {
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
        const response = await fetch(EXTRACTION_MODEL_ENDPOINT, {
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

  const title = mode === "digitize" ? "Digitize page" : "Retry page";
  const confirmLabel =
    mode === "digitize"
      ? busy
        ? "Queuing…"
        : "Digitize"
      : busy
        ? "Queuing…"
        : "Retry";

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
      titleId="retry-page-title"
      title={title}
      description={
        replacesReviewed
          ? "This page is marked reviewed. Reading it again replaces that text."
          : "Choose the model for this read. An optional note corrects what the last read missed."
      }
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
            <ModelSelect
              options={options}
              value={model}
              loading={load === "loading"}
              listed={listed}
              disabled={busy}
              onChange={(next) => {
                setModel(next);
                setError(null);
              }}
            />
            <label className="block text-sm">
              <span className="font-medium">Note for this read</span>
              <textarea
                className={`${fieldClass} mt-1.5 min-h-[4.5rem] resize-y`}
                value={instruction}
                maxLength={RETRY_INSTRUCTION_MAX}
                disabled={busy}
                placeholder="What the last read missed — a skipped map, a table read as prose…"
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
