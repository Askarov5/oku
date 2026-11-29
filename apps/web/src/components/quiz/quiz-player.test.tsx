// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CheckboxesItem, MultipleChoiceItem, QuizConfig } from "@/lib/quiz";
import { QuizPlayer } from "./quiz-player";

import "@testing-library/jest-dom/vitest";

const liveConfig: Partial<QuizConfig> = {
  timed: false,
  showResultLive: true,
  showExplanation: false,
  speedBonus: false,
  showSummary: true,
};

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

describe("QuizPlayer", () => {
  it("grades a tapped choice and hides the key on a live question", async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    render(
      <QuizPlayer
        questions={[capital]}
        config={liveConfig}
        onComplete={onComplete}
      />,
    );

    expect(screen.getByRole("heading", { name: "Capital?" })).toBeInTheDocument();
    expect(
      screen.queryByText("Bishkek is the capital."),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Osh" }));

    expect(screen.getByText("Not quite")).toBeInTheDocument();
    expect(screen.queryByText("Bishkek")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Bishkek is the capital."),
    ).not.toBeInTheDocument();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("shows a correct verdict without the explanation", async () => {
    const user = userEvent.setup();
    render(
      <QuizPlayer
        questions={[capital]}
        config={liveConfig}
        onComplete={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Bishkek" }));

    expect(screen.getByText("Correct")).toBeInTheDocument();
    expect(screen.getByText("+1000 pts")).toBeInTheDocument();
    expect(
      screen.queryByText("Bishkek is the capital."),
    ).not.toBeInTheDocument();
  });

  it("submits checkboxes and hides which answers were correct", async () => {
    const user = userEvent.setup();
    render(
      <QuizPlayer
        questions={[metals]}
        config={liveConfig}
        onComplete={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("checkbox", { name: "Wood" }));
    await user.click(screen.getByRole("button", { name: "Submit answer" }));

    expect(screen.getByText("Not quite")).toBeInTheDocument();
    expect(screen.queryByText("Iron")).not.toBeInTheDocument();
    expect(screen.queryByText("Copper")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Iron and copper are metals."),
    ).not.toBeInTheDocument();
  });
});
