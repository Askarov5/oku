// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { splitItemForStorage, type MultipleChoiceItem, type TrueFalseItem } from "@/lib/quiz";
import { QuizItemEditor } from "./quiz-item-editor";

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
  source: "teacher",
  choices: [
    { id: "a", shape: "triangle", text: "Osh" },
    { id: "b", shape: "diamond", text: "Bishkek" },
  ],
  answer: { correctChoiceId: "b" },
};

const statement: TrueFalseItem = {
  id: "q2",
  kind: "true_false",
  prompt: "Osh is the capital.",
  scenarioNote: null,
  explanation: "",
  timeLimitSec: 15,
  points: 1000,
  requireExplanation: false,
  source: "teacher",
  answer: { correct: true },
};

afterEach(() => {
  cleanup();
});

describe("QuizItemEditor", () => {
  it("keeps the marked choice in the stored answer key", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<QuizItemEditor item={capital} onChange={onChange} />);

    const marks = screen.getAllByRole("radio", { name: "Mark correct" });
    await user.click(marks[0]!);

    const saved = onChange.mock.lastCall?.[0] as MultipleChoiceItem;
    expect(saved.answer).toEqual({ correctChoiceId: "a" });

    const stored = splitItemForStorage(saved);
    expect(stored.answerKey).toEqual({ correctChoiceId: "a" });
    expect(stored.spec).toEqual({
      choices: [
        { id: "a", shape: "triangle", text: "Osh" },
        { id: "b", shape: "diamond", text: "Bishkek" },
      ],
    });
    expect(JSON.stringify(stored.spec)).not.toContain("correctChoiceId");
  });

  it("keeps the answer key when the prompt changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const Harness = (): ReactElement => {
      const [item, setItem] = useState(capital);
      return (
        <QuizItemEditor
          item={item}
          onChange={(next) => {
            onChange(next);
            setItem(next as MultipleChoiceItem);
          }}
        />
      );
    };
    render(<Harness />);

    const prompt = screen.getByDisplayValue("Capital?");
    await user.clear(prompt);
    await user.type(prompt, "City?");

    const saved = onChange.mock.lastCall?.[0] as MultipleChoiceItem;
    expect(saved.prompt).toBe("City?");
    expect(saved.answer).toEqual({ correctChoiceId: "b" });
    expect(splitItemForStorage(saved).answerKey).toEqual({
      correctChoiceId: "b",
    });
  });

  it("stores a true or false key separately from the prompt", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<QuizItemEditor item={statement} onChange={onChange} />);

    await user.click(screen.getByRole("radio", { name: "False" }));

    const saved = onChange.mock.lastCall?.[0] as TrueFalseItem;
    expect(saved.answer).toEqual({ correct: false });
    const stored = splitItemForStorage(saved);
    expect(stored.answerKey).toEqual({ correct: false });
    expect(stored.spec).toEqual({});
  });
});
