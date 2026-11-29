"use client";

import { Button, Notice, fieldClass } from "@oku/ui";
import type { FormEvent, ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import { ModelSelect } from "@/components/model-select";
import { CatalogFields } from "@/components/catalog-fields";
import { MaterialField } from "@/components/materials/material-field";
import { MaterialFrame } from "@/components/materials/material-frame";
import {
  EXTRACTION_MODEL_ENDPOINT,
  type ExtractionModelResponse,
  type ModelOption,
} from "@/lib/extraction-model";
import type { Category } from "@/lib/catalog";
import {
  MATERIAL_KIND_LABELS,
  type MaterialAdminRow,
  type MaterialPlayback,
  type TeachingMaterialKind,
  type TeachingMaterialStatus,
} from "@/lib/materials";
import type { InteractiveSlide } from "@/lib/slides";
import {
  WIDGET_STYLE_IDS,
  WIDGET_STYLE_LABELS,
  WIDGET_TEMPLATE_KINDS,
  isWidgetStyle,
  isWidgetTemplate,
  type WidgetStyleId,
  type WidgetTemplateKind,
} from "@/lib/materials/widget-options";

export interface WidgetSaved {
  id: string;
  materials: MaterialAdminRow[];
}

/** An existing bundle opened from the library for a chat revision. */
export interface WidgetStudioSeed {
  token: number;
  materialId: string;
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: number | null;
  topics: string[];
  status: TeachingMaterialStatus;
  categoryId: string;
  subcategoryId: string;
  entryUrl: string;
}

export interface WidgetStudioProps {
  onSaved: (saved: WidgetSaved) => void;
  categories?: Category[];
  seed?: WidgetStudioSeed | null;
}

interface JobPayload {
  status: "queued" | "running" | "done" | "failed";
  error?: string | null;
  previewUrl?: string | null;
  name?: string | null;
  description?: string | null;
  topics?: string[];
  kind?: string | null;
  style?: string | null;
  language?: string | null;
  grade?: number | null;
  markup?: string | null;
  script?: string | null;
}

interface WidgetFacts {
  name: string;
  description: string;
  kind: WidgetTemplateKind;
  style: WidgetStyleId;
  language: string;
  grade: string;
  topics: string;
  categoryId: string;
  subcategoryId: string;
}

interface StudioMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

interface PendingJob {
  id: string;
  mode: "generate" | "edit";
  text: string;
}

const plateClass =
  "grid gap-5 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5";

const previewSlide = (title: string): InteractiveSlide => ({
  id: "widget-preview",
  lessonNumber: 1,
  pageRef: null,
  speakerNotes: "",
  layout: "interactive",
  materialId: "preview",
  version: 1,
  placement: "full",
  title,
  caption: null,
});

const previewPlayback = (
  title: string,
  kind: TeachingMaterialKind,
  entryUrl: string,
): MaterialPlayback => ({
  materialId: "preview",
  version: 1,
  name: title,
  description: "",
  kind,
  status: "draft",
  posterUrl: "",
  entryUrl,
  latestVersion: 1,
});

const factsFromJob = (data: JobPayload, current: WidgetFacts | null): WidgetFacts => ({
  name: data.name ?? "",
  description: data.description ?? "",
  kind: data.kind && isWidgetTemplate(data.kind) ? data.kind : "simulation",
  style: data.style && isWidgetStyle(data.style) ? data.style : "classroom",
  language: data.language === "ky" || data.language === "ru" ? data.language : "en",
  grade: typeof data.grade === "number" ? String(data.grade) : "",
  topics: (data.topics ?? []).join(", "),
  categoryId: current?.categoryId ?? "",
  subcategoryId: current?.subcategoryId ?? "",
});

/** Prompt and model first. After a result: preview, metadata, and a revision thread. */
export const WidgetStudio = ({
  onSaved,
  categories = [],
  seed = null,
}: WidgetStudioProps): ReactElement => {
  const [options, setOptions] = useState<ModelOption[]>([]);
  const [listed, setListed] = useState(true);
  const [modelsReady, setModelsReady] = useState(false);
  const [model, setModel] = useState("");
  const [prompt, setPrompt] = useState("");
  const [composer, setComposer] = useState("");
  const [phase, setPhase] = useState<"idle" | "running">("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pollId, setPollId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [markup, setMarkup] = useState("");
  const [script, setScript] = useState("");
  const [facts, setFacts] = useState<WidgetFacts | null>(null);
  const [messages, setMessages] = useState<StudioMessage[]>([]);
  const [saving, setSaving] = useState<"draft" | "published" | null>(null);
  const [savedDraftId, setSavedDraftId] = useState<string | null>(null);
  const [sourceMaterialId, setSourceMaterialId] = useState<string | null>(null);
  const [jobReady, setJobReady] = useState(false);
  const pendingRef = useRef<PendingJob | null>(null);
  const appliedSeed = useRef(0);
  const deliveredRef = useRef<string | null>(null);
  const messageId = useRef(1);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(EXTRACTION_MODEL_ENDPOINT, {
          signal: AbortSignal.timeout(20_000),
        });
        if (!response.ok) {
          if (!cancelled) {
            setListed(false);
            setModelsReady(true);
          }
          return;
        }
        const data = (await response.json()) as ExtractionModelResponse;
        if (cancelled) return;
        setOptions(data.options);
        setListed(data.listed);
        setModel(data.model ?? "");
        setModelsReady(true);
      } catch {
        if (!cancelled) {
          setListed(false);
          setModelsReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!pollId) return;
    let cancelled = false;
    const tick = async (): Promise<void> => {
      try {
        const response = await fetch(`/api/admin/materials/jobs/${pollId}`);
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as JobPayload;
        if (cancelled) return;
        if (data.status === "failed") {
          setPhase("idle");
          setPollId(null);
          setError(data.error ?? "Could not generate the widget");
          return;
        }
        if (
          data.status === "done" &&
          data.previewUrl &&
          data.markup &&
          data.script &&
          data.name &&
          data.description
        ) {
          if (deliveredRef.current !== pollId) {
            const pending = pendingRef.current;
            deliveredRef.current = pollId;
            const next = factsFromJob(data, null);
            const userId = String(messageId.current++);
            const assistantId = String(messageId.current++);
            const verb = pending?.mode === "edit" ? "Updated" : "Drafted";
            setPreviewUrl(data.previewUrl);
            setMarkup(data.markup);
            setScript(data.script);
            setFacts((current) => factsFromJob(data, current));
            setMessages((current) => [
              ...current,
              { id: userId, role: "user", text: pending?.text ?? "" },
              { id: assistantId, role: "assistant", text: `${verb} ${next.name}.` },
            ]);
            if (pending?.mode === "generate") setPrompt("");
            else setComposer("");
            setJobReady(true);
          }
          setPhase("idle");
          setPollId(null);
        }
      } catch {
        if (!cancelled) {
          setPhase("idle");
          setPollId(null);
          setError("Network error while generating");
        }
      }
    };
    void tick();
    const timer = window.setInterval(() => {
      void tick();
    }, 1500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [pollId]);

  useEffect(() => {
    if (!seed || seed.token === appliedSeed.current) return;
    if (!isWidgetTemplate(seed.kind)) return;
    appliedSeed.current = seed.token;
    const assistantId = String(messageId.current++);
    setPreviewUrl(seed.entryUrl);
    setMarkup("");
    setScript("");
    setFacts({
      name: seed.name,
      description: seed.description,
      kind: seed.kind,
      style: "classroom",
      language: seed.language === "ky" || seed.language === "ru" ? seed.language : "en",
      grade: seed.grade === null ? "" : String(seed.grade),
      topics: seed.topics.join(", "),
      categoryId: seed.categoryId,
      subcategoryId: seed.subcategoryId,
    });
    setMessages([
      { id: assistantId, role: "assistant", text: `Opened ${seed.name}.` },
    ]);
    setPrompt("");
    setComposer("");
    setError(null);
    setNotice(null);
    setSavedDraftId(seed.status === "draft" ? seed.materialId : null);
    setSourceMaterialId(seed.materialId);
    setJobReady(false);
    setPollId(null);
    setPhase("idle");
    deliveredRef.current = null;
    pendingRef.current = null;
  }, [seed]);

  const queue = (mode: "generate" | "edit"): void => {
    if (!facts && mode === "edit") return;
    const text = mode === "generate" ? prompt.trim() : composer.trim();
    setError(null);
    setNotice(null);
    setPhase("running");
    const body =
      mode === "generate"
        ? { model, prompt: text }
        : {
            model,
            prompt: "",
            instruction: text,
            kind: facts?.kind,
            style: facts?.style,
            language: facts?.language,
            grade: facts?.grade,
            topics: facts?.topics,
            markup,
            script,
            materialId: sourceMaterialId ?? "",
          };
    void fetch("/api/admin/materials/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
      .then(async (response) => {
        const data = (await response.json()) as { id?: string; error?: string };
        if (!response.ok || !data.id) {
          setPhase("idle");
          setError(data.error ?? "Could not queue the widget");
          return;
        }
        pendingRef.current = { id: data.id, mode, text };
        setPollId(data.id);
      })
      .catch(() => {
        setPhase("idle");
        setError("Network error while generating");
      });
  };

  const reset = (): void => {
    const id = deliveredRef.current;
    setPreviewUrl(null);
    setMarkup("");
    setScript("");
    setFacts(null);
    setMessages([]);
    setPrompt("");
    setComposer("");
    setError(null);
    setNotice(null);
    setSavedDraftId(null);
    setSourceMaterialId(null);
    setJobReady(false);
    setPollId(null);
    setPhase("idle");
    deliveredRef.current = null;
    pendingRef.current = null;
    if (id) void fetch(`/api/admin/materials/jobs/${id}`, { method: "DELETE" });
  };

  const save = (status: "draft" | "published"): void => {
    if (!facts || !deliveredRef.current) return;
    setSaving(status);
    setError(null);
    setNotice(null);
    void fetch(`/api/admin/materials/jobs/${deliveredRef.current}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: facts.name,
        description: facts.description,
        kind: facts.kind,
        language: facts.language,
        grade: facts.grade,
        topics: facts.topics,
        categoryId: facts.categoryId,
        subcategoryId: facts.subcategoryId,
        style: facts.style,
        status,
        materialId: savedDraftId ?? "",
      }),
    })
      .then(async (response) => {
        const data = (await response.json()) as {
          error?: string;
          id?: string;
          materials?: MaterialAdminRow[];
        };
        if (!response.ok || !data.id) {
          setError(data.error ?? "Could not save the widget");
          return;
        }
        setSavedDraftId(status === "draft" ? data.id : null);
        setNotice(status === "draft" ? "Widget saved as a draft." : "Widget published.");
        onSaved({ id: data.id, materials: data.materials ?? [] });
      })
      .catch(() => setError("Network error while saving"))
      .finally(() => setSaving(null));
  };

  const patchFacts = (patch: Partial<WidgetFacts>): void => {
    setFacts((current) => (current ? { ...current, ...patch } : current));
  };

  const hasResult = Boolean(previewUrl && facts);

  const onGenerate = (event: FormEvent): void => {
    event.preventDefault();
    if (phase === "running" || !prompt.trim() || !model) return;
    queue("generate");
  };

  return (
    <div className="grid gap-4">
      {previewUrl && facts ? (
        <div className="aspect-video overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)]">
          <MaterialFrame
            live
            slide={previewSlide(facts.name || "Widget")}
            playback={previewPlayback(facts.name || "Widget", facts.kind, previewUrl)}
          />
        </div>
      ) : phase === "running" ? (
        <p role="status" className="text-sm text-[var(--text-secondary)]">
          Generating the widget…
        </p>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {notice ? <Notice>{notice}</Notice> : null}
      {hasResult && facts ? (
        <>
          <section className={plateClass} aria-labelledby="widget-details-heading">
            <div className="grid gap-1">
              <h2 id="widget-details-heading" className="text-lg font-semibold">
                Details
              </h2>
              <p className="max-w-[65ch] text-sm font-normal text-[var(--text-secondary)]">
                Teachers see this name and description when they pin the widget.
                Save keeps a draft. Publish makes it available to pin.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <MaterialField label="Name" className="sm:col-span-2">
                <input
                  value={facts.name}
                  onChange={(event) => patchFacts({ name: event.target.value })}
                  className={fieldClass}
                />
              </MaterialField>
              <MaterialField label="Description" className="sm:col-span-2">
                <textarea
                  value={facts.description}
                  onChange={(event) => patchFacts({ description: event.target.value })}
                  className={`${fieldClass} min-h-24 font-normal`}
                />
              </MaterialField>
              <MaterialField label="Template">
                <select
                  value={facts.kind}
                  onChange={(event) =>
                    patchFacts({ kind: event.target.value as WidgetTemplateKind })
                  }
                  className={`${fieldClass} font-normal`}
                >
                  {WIDGET_TEMPLATE_KINDS.map((item) => (
                    <option key={item} value={item}>
                      {MATERIAL_KIND_LABELS[item]}
                    </option>
                  ))}
                </select>
              </MaterialField>
              <MaterialField label="Style">
                <select
                  value={facts.style}
                  onChange={(event) =>
                    patchFacts({ style: event.target.value as WidgetStyleId })
                  }
                  className={`${fieldClass} font-normal`}
                >
                  {WIDGET_STYLE_IDS.map((item) => (
                    <option key={item} value={item}>
                      {WIDGET_STYLE_LABELS[item]}
                    </option>
                  ))}
                </select>
              </MaterialField>
              <MaterialField label="Language">
                <select
                  value={facts.language}
                  onChange={(event) => patchFacts({ language: event.target.value })}
                  className={`${fieldClass} font-normal`}
                >
                  <option value="en">English</option>
                  <option value="ru">Russian</option>
                  <option value="ky">Kyrgyz</option>
                </select>
              </MaterialField>
              <MaterialField label="Grade">
                <input
                  inputMode="numeric"
                  value={facts.grade}
                  onChange={(event) => patchFacts({ grade: event.target.value })}
                  className={`${fieldClass} font-normal`}
                  placeholder="Optional"
                />
              </MaterialField>
              <MaterialField label="Topics" className="sm:col-span-2">
                <input
                  value={facts.topics}
                  onChange={(event) => patchFacts({ topics: event.target.value })}
                  className={`${fieldClass} font-normal`}
                  placeholder="force, speed"
                />
              </MaterialField>
              <CatalogFields
                categories={categories}
                value={{ categoryId: facts.categoryId, subcategoryId: facts.subcategoryId }}
                emptyLabel="None"
                onChange={(next) => patchFacts(next)}
              />
            </div>
            {!jobReady && phase === "idle" ? (
              <p className="text-sm text-[var(--text-secondary)]">
                Send a change to draft a new version, then save or publish it.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] pt-4">
              <Button
                type="button"
                disabled={Boolean(saving) || phase === "running" || !jobReady || !facts.name.trim()}
                onClick={() => save("draft")}
              >
                {saving === "draft" ? "Saving…" : "Save"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(saving) || phase === "running" || !jobReady || !facts.name.trim()}
                onClick={() => save("published")}
              >
                {saving === "published" ? "Publishing…" : "Publish"}
              </Button>
            </div>
          </section>
          <section className={plateClass} aria-labelledby="widget-revise-heading">
            <div className="grid gap-1">
              <h2 id="widget-revise-heading" className="text-lg font-semibold">
                Revise
              </h2>
              <p className="max-w-[65ch] text-sm font-normal text-[var(--text-secondary)]">
                Ask for a change. The preview updates when the new draft is ready.
              </p>
            </div>
            <ol aria-label="Revisions" className="grid gap-3">
              {messages.map((message) => (
                <li
                  key={message.id}
                  className={
                    message.role === "user"
                      ? "max-w-[40rem] justify-self-end rounded-[var(--rounded-xs)] bg-[var(--accent-secondary)] px-3 py-2 text-sm text-[var(--on-accent-secondary)]"
                      : "max-w-[40rem] rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  }
                >
                  {message.text}
                </li>
              ))}
            </ol>
            <MaterialField label="Message">
              <textarea
                value={composer}
                onChange={(event) => setComposer(event.target.value)}
                className={`${fieldClass} min-h-24 font-normal`}
                placeholder="Make the slider go to 30."
                disabled={phase === "running"}
              />
            </MaterialField>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                disabled={phase === "running" || !composer.trim() || !model}
                onClick={() => queue("edit")}
              >
                {phase === "running" ? "Sending…" : "Send"}
              </Button>
              <Button type="button" variant="ghost" onClick={reset}>
                New widget
              </Button>
            </div>
          </section>
        </>
      ) : (
        <form className={plateClass} onSubmit={onGenerate}>
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold">Generate a widget</h2>
            <p className="max-w-[65ch] text-sm font-normal text-[var(--text-secondary)]">
              Describe what students should explore. The draft fills in the name,
              the template, and the topics. You correct those before saving.
            </p>
          </div>
          <MaterialField label="Prompt">
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              className={`${fieldClass} min-h-32 font-normal`}
              placeholder="A slider for speed that shows kinetic energy."
              disabled={phase === "running"}
            />
          </MaterialField>
          <ModelSelect
            options={options}
            value={model}
            loading={!modelsReady}
            listed={listed}
            disabled={phase === "running"}
            className="grid gap-1.5 text-sm"
            selectClassName={`${fieldClass} font-mono font-normal`}
            onChange={setModel}
          />
          <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
            <Button
              type="submit"
              disabled={phase === "running" || !prompt.trim() || !model}
              className="w-full sm:w-auto"
            >
              {phase === "running" ? "Generating…" : "Generate widget"}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
