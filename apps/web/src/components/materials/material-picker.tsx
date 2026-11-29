"use client";

import { fieldClass } from "@oku/ui";
import type { ReactElement } from "react";
import { useEffect, useState } from "react";
import {
  MATERIAL_KIND_LABELS,
  materialSubjectLine,
  TEACHING_MATERIAL_KINDS,
  type MaterialRef,
  type MaterialSearchHit,
  type TeachingMaterialKind,
} from "@/lib/materials";

export type MaterialPickerIntent = "pin" | "insert";

type SearchPhase = "loading" | "ready" | "error";

export interface MaterialPickerProps {
  language?: string;
  grade?: number | null;
  selected: MaterialRef[];
  onToggle: (hit: MaterialSearchHit) => void;
  /** pin toggles a lesson pin. insert adds a slide. */
  intent?: MaterialPickerIntent;
  /** Focus search when the picker opens in a dialog. */
  autoFocusSearch?: boolean;
}

const actionLabel = (intent: MaterialPickerIntent, chosen: boolean): string => {
  if (intent === "insert") return chosen ? "On a slide" : "Add slide";
  return chosen ? "Pinned" : "Pin";
};

const resultStatus = (
  phase: SearchPhase,
  hits: MaterialSearchHit[],
  filtered: boolean,
): string => {
  if (phase === "error") return "The material bank didn't respond. Try the search again.";
  if (phase === "loading") return "Searching the bank…";
  if (hits.length === 0) {
    return filtered ? "No materials match that search." : "No published materials yet.";
  }
  return hits.length === 1 ? "1 material" : `${hits.length} materials`;
};

/** Search published bank items. Used on lesson setup and in the studio. */
export const MaterialPicker = ({
  language,
  grade,
  selected,
  onToggle,
  intent = "pin",
  autoFocusSearch = false,
}: MaterialPickerProps): ReactElement => {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<TeachingMaterialKind | "">("");
  const [hits, setHits] = useState<MaterialSearchHit[]>([]);
  const [phase, setPhase] = useState<SearchPhase>("loading");

  useEffect(() => {
    const controller = new AbortController();
    setPhase("loading");
    const handle = window.setTimeout(() => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (kind) params.set("kind", kind);
      if (language) params.set("language", language);
      if (typeof grade === "number") params.set("grade", String(grade));
      void fetch(`/api/materials?${params.toString()}`, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error("search failed");
          return (await res.json()) as { materials: MaterialSearchHit[] };
        })
        .then((data) => {
          if (controller.signal.aborted) return;
          setHits(data.materials ?? []);
          setPhase("ready");
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          if (error instanceof DOMException && error.name === "AbortError") return;
          setHits([]);
          setPhase("error");
        });
    }, 200);
    return () => {
      window.clearTimeout(handle);
      controller.abort();
    };
  }, [query, kind, language, grade]);

  const filtered = query.trim().length > 0 || kind !== "";
  const status = resultStatus(phase, hits, filtered);
  const showList = phase !== "error" && hits.length > 0;

  return (
    <div className="grid gap-3 px-4 py-4">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem]">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search materials"
          aria-label="Search materials"
          autoFocus={autoFocusSearch}
          className={fieldClass}
        />
        <select
          aria-label="Material kind"
          value={kind}
          onChange={(event) =>
            setKind(event.target.value as TeachingMaterialKind | "")
          }
          className={fieldClass}
        >
          <option value="">All kinds</option>
          {TEACHING_MATERIAL_KINDS.map((item) => (
            <option key={item} value={item}>
              {MATERIAL_KIND_LABELS[item]}
            </option>
          ))}
        </select>
      </div>
      <p aria-live="polite" className="text-sm text-[var(--text-secondary)]">
        {status}
      </p>
      {showList ? (
        <ul className="grid max-h-[min(28rem,calc(100dvh-16rem))] gap-2 overflow-y-auto">
          {hits.map((hit) => {
            const chosen = selected.some((item) => item.materialId === hit.id);
            const subject = materialSubjectLine(hit.categoryName, hit.subcategoryName);
            return (
              <li key={hit.id}>
                <button
                  type="button"
                  aria-pressed={intent === "pin" ? chosen : undefined}
                  onClick={() => onToggle(hit)}
                  className={`flex w-full items-start gap-3 rounded-[var(--rounded-xs)] border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] ${
                    chosen
                      ? "border-[var(--accent-secondary)] bg-[var(--bg-hover)]"
                      : "border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={hit.posterUrl}
                    alt=""
                    className="h-16 w-28 shrink-0 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] object-cover"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {hit.name}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                      {MATERIAL_KIND_LABELS[hit.kind]}
                    </span>
                    {subject ? (
                      <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                        {subject}
                      </span>
                    ) : null}
                    <span className="mt-1 line-clamp-2 block text-sm leading-snug text-[var(--text-secondary)]">
                      {hit.description}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-sm font-semibold ${
                      chosen
                        ? "text-[var(--text-secondary)]"
                        : "text-[var(--accent-secondary)]"
                    }`}
                  >
                    {actionLabel(intent, chosen)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
};
