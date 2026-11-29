// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckboxesItem, MultipleChoiceItem } from "@/lib/quiz";
import { CheckboxesControl, MultipleChoiceControl } from "./answer-controls";

import "@testing-library/jest-dom/vitest";

const capital: MultipleChoiceItem = {
  id: "q1",
  kind: "multiple_choice",
  prompt: "Capital?",
  scenarioNote: null,
  explanation: "Bishkek is the capital.",
  timeLimitSec: 20,
  points: 1000,
  requireExplanation: false,
  choices: [
    { id: "a", shape: "triangle", text: "Osh" },
    { id: "b", shape: "diamond", text: "Bishkek" },
  ],
  answer: { correctChoiceId: "b" },
};

const metals: CheckboxesItem = {
  id: "q2",
  kind: "checkboxes",
  prompt: "Select metals",
  scenarioNote: null,
  explanation: "Iron and copper are metals.",
  timeLimitSec: 30,
  points: 1000,
  requireExplanation: false,
  choices: [
    { id: "c1", text: "Iron" },
    { id: "c2", text: "Wood" },
    { id: "c3", text: "Copper" },
  ],
  answer: { correctChoiceIds: ["c1", "c3"] },
};

afterEach(() => {
  cleanup();
});

describe("answer controls", () => {
  it("records a multiple-choice tap and locks the question", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onLock = vi.fn();
    render(
      <MultipleChoiceControl
        question={capital}
        locked={false}
        draft={null}
        onChange={onChange}
        onLock={onLock}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Bishkek" }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "multiple_choice", choiceId: "b" }),
    );
    expect(onLock).toHaveBeenCalledOnce();
    expect(
      screen.queryByText("Bishkek is the capital."),
    ).not.toBeInTheDocument();
  });

  it("records a checkbox without locking", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <CheckboxesControl
        question={metals}
        locked={false}
        draft={null}
        onChange={onChange}
      />,
    );

    await user.click(screen.getByRole("checkbox", { name: "Iron" }));

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "checkboxes", choiceIds: ["c1"] }),
    );
    expect(
      screen.queryByText("Iron and copper are metals."),
    ).not.toBeInTheDocument();
  });
});
