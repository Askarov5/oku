"use client";

import { Button, PlusIcon, SegmentedTabs, SparklesIcon, UploadIcon, fieldClass } from "@oku/ui";
import { AdminGate } from "@/components/admin-gate";
import { CatalogFields } from "@/components/catalog-fields";
import { MaterialField } from "@/components/materials/material-field";
import { MaterialFrame } from "@/components/materials/material-frame";
import { MaterialRowMenu } from "@/components/materials/material-row-menu";
import {
  WidgetStudio,
  type WidgetSaved,
  type WidgetStudioSeed,
} from "@/components/materials/widget-studio";
import type { FormEvent, ReactElement } from "react";
import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/catalog";
import {
  MATERIAL_KIND_LABELS,
  TEACHING_MATERIAL_KINDS,
  materialSubjectLine,
  type MaterialAdminRow,
  type MaterialPlayback,
  type TeachingMaterialKind,
  type TeachingMaterialStatus,
} from "@/lib/materials";
import { isWidgetTemplate } from "@/lib/materials/widget-options";
import type { InteractiveSlide } from "@/lib/slides";

interface MaterialDraft {
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: string;
  topics: string;
  status: TeachingMaterialStatus;
  categoryId: string;
  subcategoryId: string;
  file: File | null;
}

type MaterialPanel = "upload" | "generate";

const isMaterialPanel = (id: string): id is MaterialPanel =>
  id === "upload" || id === "generate";

const plateClass =
  "grid gap-5 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5";

// Tailwind's `grid` wins over the hidden attribute, so an idle panel must not
// carry a display utility. The attribute keeps it out of the accessibility tree.
const panelClass = (active: boolean): string => (active ? "grid gap-4" : "hidden");

const emptyDraft = (): MaterialDraft => ({
  name: "",
  description: "",
  kind: "simulation",
  language: "en",
  grade: "",
  topics: "",
  status: "draft",
  categoryId: "",
  subcategoryId: "",
  file: null,
});

const editSlide = (row: MaterialAdminRow): InteractiveSlide => ({
  id: row.id,
  lessonNumber: 1,
  pageRef: null,
  speakerNotes: "",
  layout: "interactive",
  materialId: row.id,
  version: row.latestVersion ?? 1,
  placement: "full",
  title: row.name,
  caption: null,
});

const editPlayback = (row: MaterialAdminRow, entryUrl: string): MaterialPlayback => ({
  materialId: row.id,
  version: row.latestVersion ?? 1,
  name: row.name,
  description: row.description,
  kind: row.kind,
  status: row.status,
  posterUrl: row.posterUrl ?? "",
  entryUrl,
  latestVersion: row.latestVersion ?? 1,
});

const draftFromRow = (row: MaterialAdminRow): MaterialDraft => ({
  name: row.name,
  description: row.description,
  kind: row.kind,
  language: row.language,
  grade: row.grade === null ? "" : String(row.grade),
  topics: row.topics.join(", "),
  status: row.status,
  categoryId: row.categoryId ?? "",
  subcategoryId: row.subcategoryId ?? "",
  file: null,
});

const rowMeta = (row: MaterialAdminRow): string => {
  const subject = materialSubjectLine(row.categoryName, row.subcategoryName);
  const kind = `${MATERIAL_KIND_LABELS[row.kind]} · ${row.status}`;
  const version = row.latestVersion ? ` · v${row.latestVersion}` : "";
  return subject ? `${subject} · ${kind}${version}` : `${kind}${version}`;
};

const AdminMaterialsPage = (): ReactElement => {
  const [rows, setRows] = useState<MaterialAdminRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<MaterialDraft>(emptyDraft);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [panel, setPanel] = useState<MaterialPanel>("upload");
  const [generateOpened, setGenerateOpened] = useState(false);
  const [seed, setSeed] = useState<WidgetStudioSeed | null>(null);
  const [studioEpoch, setStudioEpoch] = useState(0);
  const seedToken = useRef(0);
  const selected = rows.find((row) => row.id === selectedId) ?? null;

  const openRow = (row: MaterialAdminRow): void => {
    setPanel("upload");
    setSelectedId(row.id);
    setDraft(draftFromRow(row));
  };

  const startNew = (): void => {
    setPanel("upload");
    setSelectedId(null);
    setDraft(emptyDraft());
    setSeed(null);
    setNotice(null);
    setStudioEpoch((current) => current + 1);
  };

  const openWithAi = (row: MaterialAdminRow): void => {
    if (!row.entryUrl || !isWidgetTemplate(row.kind)) return;
    seedToken.current += 1;
    setSeed({
      token: seedToken.current,
      materialId: row.id,
      name: row.name,
      description: row.description,
      kind: row.kind,
      language: row.language,
      grade: row.grade,
      topics: row.topics,
      status: row.status,
      categoryId: row.categoryId ?? "",
      subcategoryId: row.subcategoryId ?? "",
      entryUrl: row.entryUrl,
    });
    setGenerateOpened(true);
    setPanel("generate");
    setSelectedId(row.id);
    setDraft(draftFromRow(row));
  };

  const removeRow = (row: MaterialAdminRow): void => {
    setNotice(null);
    void fetch(`/api/admin/materials/${row.id}`, { method: "DELETE" })
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          materials?: MaterialAdminRow[];
        };
        if (!res.ok) {
          setNotice(data.error ?? "Could not delete the material");
          return;
        }
        setRows(data.materials ?? []);
        if (selectedId === row.id) {
          setSelectedId(null);
          setDraft(emptyDraft());
        }
        if (seed?.materialId === row.id) {
          setSeed(null);
          setStudioEpoch((current) => current + 1);
        }
        setNotice(`Deleted ${row.name}.`);
      })
      .catch(() => setNotice("Network error while deleting"));
  };

  const load = async (): Promise<void> => {
    const res = await fetch("/api/admin/materials");
    if (!res.ok) {
      setNotice("Sign in as an admin to manage materials.");
      return;
    }
    const data = (await res.json()) as {
      materials: MaterialAdminRow[];
      categories?: Category[];
    };
    setRows(data.materials);
    setCategories(data.categories ?? []);
  };

  useEffect(() => {
    void load();
  }, []);

  const onWidgetSaved = (saved: WidgetSaved): void => {
    setRows(saved.materials);
    setSelectedId(saved.id);
    const created = saved.materials.find((row) => row.id === saved.id);
    if (created) setDraft(draftFromRow(created));
    setNotice(null);
  };

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    const form = new FormData();
    form.set("name", draft.name);
    form.set("description", draft.description);
    form.set("kind", draft.kind);
    form.set("language", draft.language);
    form.set("grade", draft.grade);
    form.set("topics", draft.topics);
    form.set("status", draft.status);
    form.set("categoryId", draft.categoryId);
    form.set("subcategoryId", draft.subcategoryId);
    if (draft.file) form.set("file", draft.file);
    const url = selectedId
      ? `/api/admin/materials/${selectedId}`
      : "/api/admin/materials";
    void fetch(url, { method: selectedId ? "PATCH" : "POST", body: form })
      .then(async (res) => {
        const data = (await res.json()) as {
          error?: string;
          materials?: MaterialAdminRow[];
          id?: string;
        };
        if (!res.ok) {
          setNotice(data.error ?? "Could not save the material");
          return;
        }
        setRows(data.materials ?? []);
        setNotice(selectedId ? "Material saved." : "Material created as a draft.");
        if (!selectedId && data.id) {
          setSelectedId(data.id);
          const created = data.materials?.find((row) => row.id === data.id);
          if (created) setDraft(draftFromRow(created));
        } else {
          setDraft((current) => ({ ...current, file: null }));
        }
      })
      .catch(() => setNotice("Network error while saving"))
      .finally(() => setSaving(false));
  };

  return (
    <AdminGate>
    <div className="grid gap-8 xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
      <section aria-labelledby="materials-heading">
        <h1 id="materials-heading" className="text-2xl font-semibold">
          Teaching materials
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Upload a bundle, or generate a widget from a prompt. Publish it when teachers should be able to pin it.
        </p>
        {notice ? (
          <p className="mt-4 text-sm text-[var(--text-primary)]" role="status">
            {notice}
          </p>
        ) : null}
        <Button type="button" className="mt-6 w-full" onClick={startNew}>
          <PlusIcon />
          New
        </Button>
        <ul className="mt-3 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {rows.length === 0 ? (
            <li className="py-4 text-sm text-[var(--text-secondary)]">
              No materials yet.
            </li>
          ) : (
            rows.map((row) => (
              <li
                key={row.id}
                className={`flex items-center pr-1 hover:bg-[var(--bg-hover)] ${selectedId === row.id ? "bg-[var(--bg-hover)]" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => openRow(row)}
                  aria-current={selectedId === row.id ? "true" : undefined}
                  className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left"
                >
                  {row.posterUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.posterUrl}
                      alt=""
                      className="h-12 w-20 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-12 w-20 items-center justify-center rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)]">
                      No poster
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{row.name}</span>
                    <span className="block text-xs text-[var(--text-secondary)]">
                      {rowMeta(row)}
                    </span>
                  </span>
                </button>
                <MaterialRowMenu
                  name={row.name}
                  canEditWithAi={Boolean(row.entryUrl) && isWidgetTemplate(row.kind)}
                  onEdit={() => openRow(row)}
                  onEditWithAi={() => openWithAi(row)}
                  onDelete={() => removeRow(row)}
                />
              </li>
            ))
          )}
        </ul>
      </section>

      <div className="grid gap-4">
        <SegmentedTabs
          ariaLabel="Material source"
          className="w-full sm:w-fit"
          itemClassName="min-w-0 flex-1 justify-center sm:min-w-36 sm:flex-none"
          items={[
            { id: "upload", label: "Upload", icon: <UploadIcon /> },
            { id: "generate", label: "Generate", icon: <SparklesIcon /> },
          ]}
          value={panel}
          onChange={(id) => {
            if (!isMaterialPanel(id)) return;
            if (id === "generate") setGenerateOpened(true);
            setPanel(id);
          }}
          controls="materials-workspace"
          idPrefix="materials-tab-"
        />
        <div
          id="materials-workspace"
          role="tabpanel"
          aria-labelledby={`materials-tab-${panel}`}
        >
          {generateOpened ? (
            <div hidden={panel !== "generate"} className={panelClass(panel === "generate")}>
              <WidgetStudio
                key={studioEpoch}
                seed={seed}
                categories={categories}
                onSaved={onWidgetSaved}
              />
            </div>
          ) : null}
          <div hidden={panel !== "upload"} className={panelClass(panel === "upload")}>
            {selected ? (
              <div className="aspect-video overflow-hidden border border-[var(--border-hairline)] border-t-4 border-t-[var(--accent-primary)] bg-[var(--bg-surface)]">
                {selected.entryUrl ? (
                  <MaterialFrame
                    live
                    slide={editSlide(selected)}
                    playback={editPlayback(selected, selected.entryUrl)}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center px-6 text-center text-sm text-[var(--text-secondary)]">
                    This material has no bundle to preview.
                  </div>
                )}
              </div>
            ) : null}
            <form onSubmit={onSubmit} className={plateClass}>
              <div className="grid gap-1">
                <h2 className="text-lg font-semibold">
                  {selectedId ? "Edit material" : "New material"}
                </h2>
                <p className="max-w-[65ch] text-sm text-[var(--text-secondary)]">
                  {selectedId
                    ? "Update the catalog teachers see. Add a zip only when you are replacing the bundle."
                    : "Name the material and attach its zip. It stays a draft until you publish it."}
                </p>
              </div>
              <div className="grid gap-4">
                <MaterialField label="Name">
                  <input
                    required
                    value={draft.name}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, name: event.target.value }))
                    }
                    className={`${fieldClass} font-normal`}
                  />
                </MaterialField>
                <MaterialField label="Description">
                  <textarea
                    required
                    value={draft.description}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    className={`${fieldClass} min-h-24 font-normal`}
                  />
                </MaterialField>
              </div>
              <div className="grid gap-4 border-t border-[var(--border-hairline)] pt-5 sm:grid-cols-2">
                <CatalogFields
                  categories={categories}
                  value={{ categoryId: draft.categoryId, subcategoryId: draft.subcategoryId }}
                  emptyLabel="None"
                  onChange={(next) => setDraft((current) => ({ ...current, ...next }))}
                />
                <MaterialField label="What it is">
                  <select
                    value={draft.kind}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        kind: event.target.value as TeachingMaterialKind,
                      }))
                    }
                    className={`${fieldClass} font-normal`}
                  >
                    {TEACHING_MATERIAL_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {MATERIAL_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </MaterialField>
                <MaterialField label="Status">
                  <select
                    value={draft.status}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        status: event.target.value as TeachingMaterialStatus,
                      }))
                    }
                    className={`${fieldClass} font-normal`}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                  </select>
                </MaterialField>
                <MaterialField label="Language">
                  <select
                    value={draft.language}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        language: event.target.value,
                      }))
                    }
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
                    value={draft.grade}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, grade: event.target.value }))
                    }
                    className={`${fieldClass} font-normal`}
                    placeholder="Optional"
                  />
                </MaterialField>
                <MaterialField label="Topics" className="sm:col-span-2">
                  <input
                    value={draft.topics}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, topics: event.target.value }))
                    }
                    className={`${fieldClass} font-normal`}
                    placeholder="force, speed"
                  />
                </MaterialField>
              </div>
              <div className="grid gap-1.5 border-t border-[var(--border-hairline)] pt-5">
                <MaterialField label="Bundle zip">
                  <input
                    key={studioEpoch}
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        file: event.target.files?.[0] ?? null,
                      }))
                    }
                    className={`${fieldClass} font-normal file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-semibold file:text-[var(--text-primary)]`}
                  />
                </MaterialField>
                <p className="text-sm text-[var(--text-secondary)]">
                  {selectedId
                    ? "Leave this empty to keep the current bundle. A replacement zip needs index.html and a poster at the root."
                    : "Zip with index.html and a poster (poster.png or poster.webp) at the root."}
                </p>
              </div>
              <div className="flex justify-end border-t border-[var(--border-hairline)] pt-4">
                <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                  {saving ? "Saving…" : selectedId ? "Save material" : "Create draft"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
    </AdminGate>
  );
};

export default AdminMaterialsPage;
