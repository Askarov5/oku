// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import AdminMaterialsPage from "./page";

import "@testing-library/jest-dom/vitest";

const row = {
  id: "mat-1",
  name: "Free kick",
  description: "A free kick widget.",
  kind: "simulation" as const,
  language: "en",
  grade: 9,
  topics: ["speed"],
  status: "published" as const,
  latestVersion: 9,
  posterUrl: "/api/media/materials/mat-1/v9/poster.png",
  entryUrl: "/api/media/materials/mat-1/v9/index.html",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const jsonResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }) as Response;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const requestUrl = (input: RequestInfo | URL): string => {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
};

const ensureAbortSignal = (): void => {
  if (typeof AbortSignal.any === "function") return;
  AbortSignal.any = (signals: AbortSignal[]): AbortSignal => {
    const controller = new AbortController();
    for (const signal of signals) {
      if (signal.aborted) {
        controller.abort(signal.reason);
        break;
      }
      signal.addEventListener("abort", () => controller.abort(signal.reason), {
        once: true,
      });
    }
    return controller.signal;
  };
};

interface RecordedCall {
  url: string;
  method: string;
  form: FormData | null;
}

const stubFetch = (): void => {
  ensureAbortSignal();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url.includes("/api/admin/session")) return jsonResponse({ ok: true });
      if (url.includes("/api/admin/materials")) return jsonResponse({ materials: [row] });
      return jsonResponse({
        options: [],
        model: "",
        listed: false,
      });
    }),
  );
};

const stubMaterials = (
  calls: RecordedCall[],
  respond: (call: RecordedCall) => Promise<Response>,
): void => {
  ensureAbortSignal();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const call: RecordedCall = {
        url: requestUrl(input),
        method: init?.method ?? "GET",
        form: init?.body instanceof FormData ? init.body : null,
      };
      calls.push(call);
      if (call.url.includes("/api/admin/session")) return jsonResponse({ ok: true });
      if (call.url.includes("/api/admin/materials")) return respond(call);
      return jsonResponse({ options: [], model: "", listed: false });
    }),
  );
};

describe("AdminMaterialsPage", () => {
  it("opens on Upload and keeps Generate to a prompt", async () => {
    stubFetch();
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Teaching materials" })).toBeInTheDocument();
    });
    expect(screen.getByRole("tab", { name: "Upload" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: "Upload" }).querySelector("svg")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Generate" }).querySelector("svg")).toBeTruthy();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" }).closest("form")).not.toHaveClass(
      "max-w-2xl",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toBeInTheDocument();
    expect(screen.queryByTitle("Free kick")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Prompt" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Generate" }));
    expect(screen.getByRole("heading", { name: "Generate a widget" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Prompt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate widget" })).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Name" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "New material" })).not.toBeInTheDocument();
    const uploadPanel = screen
      .getByRole("heading", { name: "New material", hidden: true })
      .closest("form")?.parentElement;
    expect(uploadPanel).toHaveAttribute("hidden");
    expect(uploadPanel).toHaveClass("hidden");
    expect(uploadPanel).not.toHaveClass("grid");
  });

  it("opens a library row on Upload", async () => {
    stubFetch();
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await screen.findByRole("button", { name: /^Free kick/ });
    await user.click(screen.getByRole("tab", { name: "Generate" }));
    await user.click(screen.getByRole("button", { name: /^Free kick/ }));
    expect(screen.getByRole("tab", { name: "Upload" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Free kick");
    expect(screen.getByTitle("Free kick")).toHaveAttribute(
      "src",
      expect.stringContaining("/api/media/materials/mat-1/v9/index.html"),
    );
    expect(screen.getByRole("button", { name: /^Free kick/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  it("opens the row menu for edit, an AI revision, and delete", async () => {
    ensureAbortSignal();
    const calls: Array<{ url: string; method: string }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input);
        const method = init?.method ?? "GET";
        calls.push({ url, method });
        if (url.includes("/api/admin/session")) return jsonResponse({ ok: true });
        if (method === "DELETE") return jsonResponse({ materials: [] });
        if (url.includes("/api/admin/materials")) return jsonResponse({ materials: [row] });
        return jsonResponse({ options: [], model: "", listed: false });
      }),
    );
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for Free kick" }));
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Edit with AI" })).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Edit with AI" }));
    expect(screen.getByRole("tab", { name: "Generate" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Free kick");
    expect(screen.getByRole("list", { name: "Revisions" })).toHaveTextContent(
      "Opened Free kick.",
    );

    await user.click(screen.getByRole("button", { name: "Actions for Free kick" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete Free kick" }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /^Free kick/ })).not.toBeInTheDocument();
    });
    expect(calls.some((call) => call.method === "DELETE" && call.url.includes("/api/admin/materials/mat-1"))).toBe(
      true,
    );
  });

  it("New clears the upload draft and the generate studio", async () => {
    ensureAbortSignal();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = requestUrl(input);
        if (url.includes("/api/admin/session")) return jsonResponse({ ok: true });
        if (url.includes("/api/admin/materials")) return jsonResponse({ materials: [row] });
        return jsonResponse({ options: [], model: "", listed: false });
      }),
    );
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for Free kick" }));
    await user.click(screen.getByRole("menuitem", { name: "Edit with AI" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Free kick");
    expect(screen.getByRole("list", { name: "Revisions" })).toHaveTextContent("Opened Free kick.");

    await user.click(screen.getByRole("button", { name: "New" }));
    expect(screen.getByRole("heading", { name: "New material" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue("");
    expect(screen.getByRole("button", { name: /^Free kick/ })).not.toHaveAttribute("aria-current");

    await user.click(screen.getByRole("tab", { name: "Generate" }));
    expect(screen.getByRole("heading", { name: "Generate a widget" })).toBeInTheDocument();
    expect(screen.queryByText("The widget shows up here after you generate it.")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Prompt" })).toHaveValue("");
    expect(screen.queryByRole("heading", { name: "Details" })).not.toBeInTheDocument();
    expect(screen.queryByText("Opened Free kick.")).not.toBeInTheDocument();
  });

  it("starts a blank upload from the sidebar", async () => {
    stubFetch();
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await user.click(await screen.findByRole("button", { name: /^Free kick/ }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Free kick");
    await user.click(screen.getByRole("button", { name: "New" }));
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("");
    expect(screen.getByRole("heading", { name: "New material" })).toBeInTheDocument();
  });

  it("creates a draft from the upload form and selects the new row", async () => {
    const catalog = [
      {
        id: "physics",
        name: "Physics",
        subcategories: [{ id: "mechanics", name: "Mechanics" }],
      },
    ];
    const created = {
      ...row,
      id: "mat-new",
      name: "Pendulum",
      description: "A swinging mass.",
      status: "draft" as const,
      latestVersion: 1,
      posterUrl: "/api/media/materials/mat-new/v1/poster.png",
      entryUrl: "/api/media/materials/mat-new/v1/index.html",
      categoryId: "physics",
      subcategoryId: "mechanics",
      categoryName: "Physics",
      subcategoryName: "Mechanics",
    };
    const calls: RecordedCall[] = [];
    stubMaterials(calls, async (call) => {
      if (call.method === "POST") return jsonResponse({ id: created.id, materials: [created, row] }, 201);
      return jsonResponse({ materials: [row], categories: catalog });
    });
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await screen.findByRole("heading", { name: "Teaching materials" });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Pendulum");
    await user.type(screen.getByRole("textbox", { name: "Description" }), "A swinging mass.");
    await user.click(await screen.findByRole("combobox", { name: "Category" }));
    await user.click(await screen.findByRole("option", { name: "Physics" }));
    await user.click(await screen.findByRole("combobox", { name: "Subcategory" }));
    await user.click(await screen.findByRole("option", { name: "Mechanics" }));
    await user.upload(
      screen.getByLabelText("Bundle zip"),
      new File(["bundle"], "pendulum.zip", { type: "application/zip" }),
    );
    await user.click(screen.getByRole("button", { name: "Create draft" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Material created as a draft.");
    expect(screen.getByRole("heading", { name: "Edit material" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Pendulum/ })).toHaveAttribute("aria-current", "true");
    expect(screen.getByTitle("Pendulum")).toHaveAttribute(
      "src",
      expect.stringContaining("/api/media/materials/mat-new/v1/index.html"),
    );
    const post = calls.find((call) => call.method === "POST");
    expect(post?.url).toBe("/api/admin/materials");
    expect(post?.form?.get("name")).toBe("Pendulum");
    expect(post?.form?.get("description")).toBe("A swinging mass.");
    expect(post?.form?.get("kind")).toBe("simulation");
    expect(post?.form?.get("status")).toBe("draft");
    expect(post?.form?.get("categoryId")).toBe("physics");
    expect(post?.form?.get("subcategoryId")).toBe("mechanics");
    const file = post?.form?.get("file");
    expect(file).toBeInstanceOf(File);
    expect(file instanceof File ? file.name : "").toBe("pendulum.zip");
  });

  it("saves an open material as published", async () => {
    const calls: RecordedCall[] = [];
    stubMaterials(calls, async (call) => {
      if (call.method === "PATCH") {
        return jsonResponse({ materials: [{ ...row, status: "published" as const }] });
      }
      return jsonResponse({ materials: [row] });
    });
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await user.click(await screen.findByRole("button", { name: /^Free kick/ }));
    await user.click(screen.getByRole("combobox", { name: "Status" }));
    await user.click(screen.getByRole("option", { name: "Published" }));
    await user.click(screen.getByRole("button", { name: "Save material" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Material saved.");
    expect(screen.getByRole("button", { name: /^Free kick/ })).toHaveTextContent("published");
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.url).toBe("/api/admin/materials/mat-1");
    expect(patch?.form?.get("name")).toBe("Free kick");
    expect(patch?.form?.get("status")).toBe("published");
    expect(patch?.form?.get("file")).toBeNull();
  });

  it("shows the bundle error and leaves the draft unselected", async () => {
    const calls: RecordedCall[] = [];
    stubMaterials(calls, async (call) => {
      if (call.method === "POST") {
        return jsonResponse({ error: "Zip must include index.html" }, 400);
      }
      return jsonResponse({ materials: [row] });
    });
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await screen.findByRole("heading", { name: "Teaching materials" });
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Pendulum");
    await user.type(screen.getByRole("textbox", { name: "Description" }), "A swinging mass.");
    await user.click(screen.getByRole("button", { name: "Create draft" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Zip must include index.html");
    expect(screen.getByRole("heading", { name: "New material" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Pendulum/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create draft" })).toBeEnabled();
  });

  it("asks for an admin session when the library list is refused", async () => {
    ensureAbortSignal();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = requestUrl(input);
        if (url.includes("/api/admin/session")) return jsonResponse({ ok: true });
        if (url.includes("/api/admin/materials")) return jsonResponse({ error: "Unauthorized" }, 401);
        return jsonResponse({ options: [], model: "", listed: false });
      }),
    );
    render(<AdminMaterialsPage />);
    expect(await screen.findByText("Sign in as an admin to manage materials.")).toBeInTheDocument();
    expect(screen.getByText("No materials yet.")).toBeInTheDocument();
  });

  it("keeps the row when delete is refused", async () => {
    const calls: RecordedCall[] = [];
    stubMaterials(calls, async (call) => {
      if (call.method === "DELETE") return jsonResponse({ error: "Material not found" }, 404);
      return jsonResponse({ materials: [row] });
    });
    const user = userEvent.setup();
    render(<AdminMaterialsPage />);
    await user.click(await screen.findByRole("button", { name: "Actions for Free kick" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete Free kick" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Material not found");
    expect(screen.getByRole("button", { name: /^Free kick/ })).toBeInTheDocument();
  });
});
