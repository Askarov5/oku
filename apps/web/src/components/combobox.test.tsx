// @vitest-environment jsdom

import { Combobox } from "@oku/ui";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import "@testing-library/jest-dom/vitest";

afterEach(() => {
  cleanup();
});

const Harness = (): ReactElement => {
  const [value, setValue] = useState("");
  return (
    <Combobox
      aria-label="Language"
      value={value}
      placeholder="Search languages"
      options={[
        { value: "ky", label: "Kyrgyz" },
        { value: "ru", label: "Russian" },
        { value: "en", label: "English" },
      ]}
      onChange={setValue}
    />
  );
};

describe("Combobox", () => {
  it("filters by the typed search and keeps the chosen label", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const field = screen.getByRole("combobox", { name: "Language" });
    await user.click(field);
    await user.type(field, "rus");
    expect(screen.getByRole("option", { name: "Russian" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Kyrgyz" })).not.toBeInTheDocument();
    expect(document.body).not.toHaveAttribute("data-scroll-locked");
    await user.click(screen.getByRole("option", { name: "Russian" }));
    expect(field).toHaveValue("Russian");
  });

  it("filters inside groups and hides groups with no matches", async () => {
    const user = userEvent.setup();
    render(
      <Combobox
        aria-label="Model"
        value=""
        groups={[
          {
            label: "OpenAI",
            options: [{ value: "gpt", label: "GPT" }],
          },
          {
            label: "Anthropic",
            options: [{ value: "claude", label: "Claude" }],
          },
        ]}
        onChange={() => undefined}
      />,
    );
    const field = screen.getByRole("combobox", { name: "Model" });
    await user.click(field);
    await user.type(field, "cla");
    expect(screen.getByText("Anthropic")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Claude" })).toBeInTheDocument();
    expect(screen.queryByText("OpenAI")).not.toBeInTheDocument();
  });

  it("stays invalid until a value is chosen", async () => {
    const user = userEvent.setup();
    const RequiredField = (): ReactElement => {
      const [value, setValue] = useState("");
      return (
        <form aria-label="Lesson">
          <Combobox
            required
            aria-label="Language"
            value={value}
            options={[{ value: "ru", label: "Russian" }]}
            onChange={setValue}
          />
        </form>
      );
    };
    render(<RequiredField />);
    const form = screen.getByRole("form", { name: "Lesson" });
    expect(form.checkValidity()).toBe(false);
    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(screen.getByRole("option", { name: "Russian" }));
    expect(form.checkValidity()).toBe(true);
  });

  it("says when nothing matches", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const field = screen.getByRole("combobox", { name: "Language" });
    await user.click(field);
    await user.type(field, "zzz");
    expect(screen.getByText("No matches")).toBeInTheDocument();
    expect(screen.queryByRole("option")).not.toBeInTheDocument();
  });
});
