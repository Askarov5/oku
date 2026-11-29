// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MaterialPicker } from "./material-picker";

import "@testing-library/jest-dom/vitest";

const hit = {
  id: "mat-1",
  name: "Free kick",
  description: "A soccer free kick and kinetic energy.",
  kind: "simulation" as const,
  language: "en",
  grade: 9,
  topics: ["kinetic energy"],
  posterUrl: "/poster.png",
  latestVersion: 1,
  categoryId: "physics",
  subcategoryId: "mechanics",
  categoryName: "Physics",
  subcategoryName: "Mechanics",
};

const jsonResponse = (body: unknown, ok = true): Response =>
  ({
    ok,
    json: async () => body,
  }) as Response;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("MaterialPicker", () => {
  it("keeps the empty bank hidden until search settles", async () => {
    let resolveFetch: (value: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise<Response>((resolve) => {
            resolveFetch = resolve;
          }),
      ),
    );

    render(<MaterialPicker selected={[]} onToggle={vi.fn()} />);

    expect(screen.getByText("Searching the bank…")).toBeInTheDocument();
    expect(screen.queryByText("No published materials yet.")).not.toBeInTheDocument();

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    resolveFetch(jsonResponse({ materials: [hit] }));

    const row = await screen.findByRole("button", { name: /Free kick/ });
    expect(row).toHaveTextContent("Simulation");
    expect(row).toHaveTextContent("Physics · Mechanics");
    expect(screen.getByText("1 material")).toBeInTheDocument();
  });

  it("pins a chosen material and leaves the others as Pin", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ materials: [hit] })),
    );
    const onToggle = vi.fn();

    render(
      <MaterialPicker
        selected={[{ materialId: hit.id, version: 1 }]}
        onToggle={onToggle}
      />,
    );

    const row = await screen.findByRole("button", { name: /Free kick/ });
    expect(row).toHaveAttribute("aria-pressed", "true");
    expect(row).toHaveTextContent("Pinned");
    await userEvent.setup().click(row);
    expect(onToggle).toHaveBeenCalledWith(hit);
  });

  it("names an insert as Add slide", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({ materials: [hit] })),
    );

    render(
      <MaterialPicker intent="insert" selected={[]} onToggle={vi.fn()} />,
    );

    expect(await screen.findByRole("button", { name: /Add slide/ })).toBeInTheDocument();
  });

  it("says when the bank does not respond", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse({}, false)),
    );

    render(<MaterialPicker selected={[]} onToggle={vi.fn()} />);

    expect(
      await screen.findByText("The material bank didn't respond. Try the search again."),
    ).toBeInTheDocument();
  });
});
