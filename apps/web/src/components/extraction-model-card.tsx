"use client";

import { Button, Card, Notice, fieldClass } from "@oku/ui";
import type { NoticeState } from "@oku/ui";
import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";
import { ModelSelect } from "@/components/model-select";
import {
  EXTRACTION_MODEL_ENDPOINT,
  modelLabel,
} from "@/lib/extraction-model";
import type {
  ExtractionModelResponse,
  ModelOption,
} from "@/lib/extraction-model";

const ENDPOINT = EXTRACTION_MODEL_ENDPOINT;

type LoadState = "loading" | "ready" | "failed";

interface ExtractionModelCardProps {
  /** The request started with the catalog, so this card does not fetch again. */
  initial: Promise<ExtractionModelResponse | null>;
}

/** Lets an admin choose the model that reads pages into text. */
export const ExtractionModelCard = ({
  initial,
}: ExtractionModelCardProps): ReactElement => {
  const [state, setState] = useState<LoadState>("loading");
  const [options, setOptions] = useState<ModelOption[]>([]);
  const [listed, setListed] = useState(true);
  // `saved` is what the worker will use; `chosen` is what the select shows.
  const [saved, setSaved] = useState<string | null>(null);
  const [chosen, setChosen] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<NoticeState | null>(null);

  useEffect(() => {
    let cancelled = false;
    void initial.then((data) => {
      if (cancelled) return;
      if (!data) {
        setState("failed");
        return;
      }
      setOptions(data.options);
      setListed(data.listed);
      setSaved(data.model);
      setChosen(data.model ?? "");
      setState("ready");
    });
    return () => {
      cancelled = true;
    };
  }, [initial]);

  const onSave = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(ENDPOINT, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: chosen }),
      });
      const data = (await response.json()) as {
        model?: string;
        error?: string;
      };
      if (!response.ok || !data.model) {
        setMessage({
          text: data.error ?? "The model was not saved",
          tone: "error",
        });
        return;
      }
      setSaved(data.model);
      setMessage({
        text: `Saved. New extraction jobs use ${modelLabel(data.model)}.`,
        tone: "info",
      });
    } catch {
      setMessage({ text: "The model was not saved", tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="max-sm:p-4">
      <h3 className="text-lg font-semibold">Extraction model</h3>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        Reads each page into text. A change applies to extraction jobs that
        start after it; a job already running keeps its model.
      </p>

      {state === "failed" ? (
        <Notice tone="error" className="mt-4">
          The model setting could not be loaded. Reload the page to try again.
        </Notice>
      ) : (
        <form className="mt-4 grid gap-4" onSubmit={onSave}>
          <ModelSelect
            options={options}
            value={chosen}
            loading={state === "loading"}
            listed={listed}
            disabled={busy}
            requireChoice={state === "ready" && saved === null}
            selectClassName={`${fieldClass} mt-1 font-mono`}
            onChange={(next) => {
              setChosen(next);
              setMessage(null);
            }}
          />
          {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
          <div>
            <Button
              type="submit"
              variant="ghost"
              disabled={state !== "ready" || busy || chosen === (saved ?? "")}
            >
              {busy ? "Saving…" : "Save model"}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
