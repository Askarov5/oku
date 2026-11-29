"use client";

import { Button, fieldClass } from "@oku/ui";
import { AdminGate } from "@/components/admin-gate";
import type { FormEvent, ReactElement } from "react";
import { useEffect, useState } from "react";
import {
  MATERIAL_KIND_LABELS,
  TEACHING_MATERIAL_KINDS,
  type MaterialAdminRow,
  type TeachingMaterialKind,
  type TeachingMaterialStatus,
} from "@/lib/materials";

interface MaterialDraft {
  name: string;
  description: string;
  kind: TeachingMaterialKind;
  language: string;
  grade: string;
  topics: string;
  status: TeachingMaterialStatus;
  file: File | null;
}

const emptyDraft = (): MaterialDraft => ({
  name: "",
  description: "",
  kind: "simulation",
  language: "en",
  grade: "",
  topics: "",
  status: "draft",
  file: null,
});

const draftFromRow = (row: MaterialAdminRow): MaterialDraft => ({
  name: row.name,
  description: row.description,
  kind: row.kind,
  language: row.language,
  grade: row.grade === null ? "" : String(row.grade),
  topics: row.topics.join(", "),
  status: row.status,
  file: null,
});

const AdminMaterialsPage = (): ReactElement => {
  const [rows, setRows] = useState<MaterialAdminRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<MaterialDraft>(emptyDraft);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async (): Promise<void> => {
    const res = await fetch("/api/admin/materials");
    if (!res.ok) {
      setNotice("Sign in as an admin to manage materials.");
      return;
    }
    const data = (await res.json()) as { materials: MaterialAdminRow[] };
    setRows(data.materials);
  };

  useEffect(() => {
    void load();
  }, []);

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
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <section aria-labelledby="materials-heading">
        <h1 id="materials-heading" className="text-2xl font-semibold">
          Teaching materials
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
          Upload an HTML bundle with index.html and a poster. Publish it when teachers should be able to pin it and generation should see it.
        </p>
        {notice ? (
          <p className="mt-4 text-sm text-[var(--text-primary)]" role="status">
            {notice}
          </p>
        ) : null}
        <ul className="mt-6 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {rows.length === 0 ? (
            <li className="py-4 text-sm text-[var(--text-secondary)]">
              No materials yet.
            </li>
          ) : (
            rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(row.id);
                    setDraft(draftFromRow(row));
                  }}
                  className="flex w-full items-center gap-3 py-3 text-left hover:bg-[var(--bg-hover)]"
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
                      {MATERIAL_KIND_LABELS[row.kind]} · {row.status}
                      {row.latestVersion ? ` · v${row.latestVersion}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      <form
        onSubmit={onSubmit}
        className="grid h-fit gap-3 rounded-[var(--rounded-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">
            {selectedId ? "Edit material" : "New material"}
          </h2>
          {selectedId ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedId(null);
                setDraft(emptyDraft());
              }}
            >
              New
            </Button>
          ) : null}
        </div>
        <label className="grid gap-1 text-sm">
          Name
          <input
            required
            value={draft.name}
            onChange={(event) =>
              setDraft((current) => ({ ...current, name: event.target.value }))
            }
            className={fieldClass}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Description
          <textarea
            required
            value={draft.description}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            className={`${fieldClass} min-h-24`}
          />
        </label>
        <label className="grid gap-1 text-sm">
          What it is
          <select
            value={draft.kind}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                kind: event.target.value as TeachingMaterialKind,
              }))
            }
            className={fieldClass}
          >
            {TEACHING_MATERIAL_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {MATERIAL_KIND_LABELS[kind]}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1 text-sm">
            Language
            <select
              value={draft.language}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  language: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="en">English</option>
              <option value="ru">Russian</option>
              <option value="ky">Kyrgyz</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            Grade
            <input
              inputMode="numeric"
              value={draft.grade}
              onChange={(event) =>
                setDraft((current) => ({ ...current, grade: event.target.value }))
              }
              className={fieldClass}
              placeholder="Optional"
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm">
          Topics
          <input
            value={draft.topics}
            onChange={(event) =>
              setDraft((current) => ({ ...current, topics: event.target.value }))
            }
            className={fieldClass}
            placeholder="force, speed"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Status
          <select
            value={draft.status}
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                status: event.target.value as TeachingMaterialStatus,
              }))
            }
            className={fieldClass}
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Bundle zip
          <input
            type="file"
            accept=".zip,application/zip"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                file: event.target.files?.[0] ?? null,
              }))
            }
            className="text-sm"
          />
        </label>
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : selectedId ? "Save material" : "Create draft"}
        </Button>
      </form>
    </div>
    </AdminGate>
  );
};

export default AdminMaterialsPage;
