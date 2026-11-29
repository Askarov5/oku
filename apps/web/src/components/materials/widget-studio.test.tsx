// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { WidgetStudio } from "./widget-studio";

import "@testing-library/jest-dom/vitest";

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
  Element.prototype.scrollIntoView = () => undefined;
});

const models = {
  options: [
    {
      id: "gemini/gemini-2.5-flash",
      label: "gemini-2.5-flash",
      provider: "gemini" as const,
    },
  ],
  model: "gemini/gemini-2.5-flash",
  listed: true,
};

const doneJob = {
  id: "job-1",
  status: "done",
  previewUrl: "/api/media/materials/_preview/job-1/index.html",
  name: "Speed and energy",
  description: "Move the slider and watch the number grow.",
  topics: ["speed"],
  kind: "simulation",
  style: "classroom",
  language: "en",
  grade: 9,
  markup: "<main><p>0</p></main>",
  script: 'document.getElementById("speed");',
};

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

describe("WidgetStudio", () => {
  it("leaves the model picker usable when the list is refused", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ error: "Sign in" }, 401)),
    );
    render(<WidgetStudio onSaved={() => undefined} />);
    await waitFor(() => {
      expect(screen.getByRole("combobox", { name: "Model" })).toBeEnabled();
    });
    expect(screen.getByRole("combobox", { name: "Model" })).not.toHaveTextContent(
      "Loading",
    );
  });

  it("starts with a prompt, a model, and submit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(models)),
    );
    render(<WidgetStudio onSaved={() => undefined} />);
    expect(screen.getByRole("heading", { name: "Generate a widget" })).toBeInTheDocument();
    expect(screen.queryByText("The widget shows up here after you generate it.")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Prompt" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Generate widget" })).toBeDisabled();
    expect(screen.queryByRole("combobox", { name: /Template/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /Style/ })).not.toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate widget" })).toBeDisabled();
    });
  });

  it("shows the preview, the model's metadata, and the prompt in the thread", async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/admin/settings/extraction-model")) return jsonResponse(models);
        if (init?.method === "POST") {
          posts.push(JSON.parse(String(init.body)));
          return jsonResponse({ id: "job-1", mode: "generate" }, 201);
        }
        return jsonResponse(doneJob);
      }),
    );
    const user = userEvent.setup();
    render(<WidgetStudio onSaved={() => undefined} />);
    await user.type(
      screen.getByRole("textbox", { name: "Prompt" }),
      "Show kinetic energy.",
    );
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate widget" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Generate widget" }));
    await waitFor(() => {
      expect(screen.getByTitle("Speed and energy")).toBeInTheDocument();
    });
    expect(posts[0]).toEqual({
      model: "gemini/gemini-2.5-flash",
      prompt: "Show kinetic energy.",
    });
    expect(screen.getByRole("heading", { name: "Details" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Revise" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Generate a widget" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Speed and energy");
    expect(screen.getByRole("list", { name: "Revisions" })).toHaveTextContent(
      "Show kinetic energy.",
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
    expect(screen.queryByRole("textbox", { name: "Prompt" })).not.toBeInTheDocument();
  });

  it("saves a finished widget on the job route and returns the library list", async () => {
    const onSaved = vi.fn();
    const posts: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/admin/settings/extraction-model")) return jsonResponse(models);
        if (init?.method === "POST" && url.endsWith("/jobs")) {
          return jsonResponse({ id: "job-1", mode: "generate" }, 201);
        }
        if (init?.method === "POST") {
          posts.push({ url, body: JSON.parse(String(init.body)) });
          return jsonResponse({
            id: "mat-new",
            materials: [
              {
                id: "mat-new",
                name: "Speed and energy",
                description: "Move the slider and watch the number grow.",
                kind: "simulation",
                language: "en",
                grade: 9,
                topics: ["speed"],
                status: "draft",
                latestVersion: 1,
                posterUrl: null,
                entryUrl: null,
                updatedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          });
        }
        return jsonResponse(doneJob);
      }),
    );
    const user = userEvent.setup();
    render(<WidgetStudio onSaved={onSaved} />);
    await user.type(screen.getByRole("textbox", { name: "Prompt" }), "Show kinetic energy.");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate widget" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Generate widget" }));
    await user.click(await screen.findByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(onSaved).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "mat-new",
          materials: [expect.objectContaining({ id: "mat-new", name: "Speed and energy" })],
        }),
      );
    });
    expect(posts[0]?.url).toBe("/api/admin/materials/jobs/job-1");
    expect(screen.getByRole("status")).toHaveTextContent("Widget saved as a draft.");
  });

  it("revises an opened bundle and sends its id with the instruction", async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/admin/settings/extraction-model")) return jsonResponse(models);
        if (init?.method === "POST") {
          posts.push(JSON.parse(String(init.body)));
          return jsonResponse({ id: "job-2", mode: "edit" }, 201);
        }
        return jsonResponse(doneJob);
      }),
    );
    const user = userEvent.setup();
    render(
      <WidgetStudio
        onSaved={() => undefined}
        seed={{
          token: 1,
          materialId: "mat-1",
          name: "Free kick",
          description: "A free kick widget.",
          kind: "simulation",
          language: "en",
          grade: 9,
          topics: ["speed"],
          status: "published",
          categoryId: "physics",
          subcategoryId: "mechanics",
          entryUrl: "/api/media/materials/mat-1/v9/index.html",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Details" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Generate a widget" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Free kick");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await user.type(screen.getByRole("textbox", { name: "Message" }), "Add a reset button.");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Send" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => {
      expect(posts[0]).toEqual(
        expect.objectContaining({
          instruction: "Add a reset button.",
          materialId: "mat-1",
          markup: "",
          script: "",
        }),
      );
    });
  });

  it("shows the job error and returns to the prompt", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/admin/settings/extraction-model")) return jsonResponse(models);
        if (init?.method === "POST") return jsonResponse({ id: "job-1", mode: "generate" }, 201);
        return jsonResponse({
          id: "job-1",
          status: "failed",
          error: "The model refused the widget",
        });
      }),
    );
    const user = userEvent.setup();
    render(<WidgetStudio onSaved={() => undefined} />);
    await user.type(screen.getByRole("textbox", { name: "Prompt" }), "Show kinetic energy.");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate widget" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Generate widget" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The model refused the widget");
    expect(screen.getByRole("heading", { name: "Generate a widget" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Prompt" })).toHaveValue("Show kinetic energy.");
    expect(screen.getByRole("button", { name: "Generate widget" })).toBeEnabled();
  });

  it("publishes a finished widget", async () => {
    const posts: Array<{ url: string; body: { status?: string; categoryId?: string; subcategoryId?: string } }> = [];
    const catalog = [
      {
        id: "physics",
        name: "Physics",
        subcategories: [{ id: "mechanics", name: "Mechanics" }],
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes("/api/admin/settings/extraction-model")) return jsonResponse(models);
        if (init?.method === "POST" && url.endsWith("/jobs")) {
          return jsonResponse({ id: "job-1", mode: "generate" }, 201);
        }
        if (init?.method === "POST") {
          posts.push({
            url,
            body: JSON.parse(String(init.body)) as {
              status?: string;
              categoryId?: string;
              subcategoryId?: string;
            },
          });
          return jsonResponse({
            id: "mat-new",
            materials: [
              {
                id: "mat-new",
                name: "Speed and energy",
                description: "Move the slider and watch the number grow.",
                kind: "simulation",
                language: "en",
                grade: 9,
                topics: ["speed"],
                status: "published",
                latestVersion: 1,
                posterUrl: null,
                entryUrl: null,
                updatedAt: "2026-01-01T00:00:00.000Z",
              },
            ],
          });
        }
        return jsonResponse(doneJob);
      }),
    );
    const user = userEvent.setup();
    render(<WidgetStudio categories={catalog} onSaved={() => undefined} />);
    await user.type(screen.getByRole("textbox", { name: "Prompt" }), "Show kinetic energy.");
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Generate widget" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Generate widget" }));
    await user.click(await screen.findByRole("combobox", { name: "Category" }));
    await user.click(await screen.findByRole("option", { name: "Physics" }));
    await user.click(await screen.findByRole("combobox", { name: "Subcategory" }));
    await user.click(await screen.findByRole("option", { name: "Mechanics" }));
    await user.click(await screen.findByRole("button", { name: "Publish" }));
    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Widget published.");
    });
    expect(posts[0]?.url).toBe("/api/admin/materials/jobs/job-1");
    expect(posts[0]?.body.status).toBe("published");
    expect(posts[0]?.body.categoryId).toBe("physics");
    expect(posts[0]?.body.subcategoryId).toBe("mechanics");
  });
});
