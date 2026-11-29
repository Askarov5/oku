// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { LessonAccess, LessonWorkspace } from "@/lib/lesson-studio";
import type { QuizItem } from "@/lib/quiz";
import { LessonAccessControls } from "./lesson-access-controls";

import "@testing-library/jest-dom/vitest";

const question: QuizItem = {
  id: "q1",
  kind: "true_false",
  prompt: "Ready?",
  scenarioNote: null,
  explanation: "",
  timeLimitSec: 15,
  points: 1000,
  requireExplanation: false,
  answer: { correct: true },
};

const workspace = (
  access: LessonAccess,
  extras: Partial<LessonWorkspace> = {},
): LessonWorkspace => ({
  id: "lesson-1",
  shareCode: "share-1",
  title: "Rivers",
  access,
  bookId: "book-1",
  bookTitle: "Geography",
  language: "ru",
  unitIndex: 0,
  unitTitle: "Rivers",
  pageRangeLabel: "pp. 1–4",
  audience: "Grade 9",
  amountOfLessons: 1,
  minutesPerLesson: 45,
  creativeAngle: "",
  deliverables: { slides: true, kahootTest: true, homework: true },
  stage: "studio",
  attachments: [],
  planBlocks: [],
  slides: [],
  questions: [question],
  homework: [],
  leaderboard: [],
  updatedAt: "2026-11-29T00:00:00.000Z",
  ...extras,
});

afterEach(() => {
  cleanup();
});

describe("LessonAccessControls", () => {
  it("hides share links while the lesson is a draft", () => {
    render(
      <LessonAccessControls
        workspace={workspace("draft")}
        onAccessChange={vi.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Draft" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.queryByRole("button", { name: "Copy student quiz link" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy public lesson link" }),
    ).not.toBeInTheDocument();
  });

  it("opens the quiz link when the teacher switches a draft to private", async () => {
    const user = userEvent.setup();
    const onAccessChange = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <LessonAccessControls
        workspace={workspace("draft")}
        onAccessChange={onAccessChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Private" }));

    expect(onAccessChange).toHaveBeenCalledWith("private");
    rerender(
      <LessonAccessControls
        workspace={workspace("private")}
        onAccessChange={onAccessChange}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Copy student quiz link" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy public lesson link" }),
    ).not.toBeInTheDocument();
  });

  it("asks before a public lesson is narrowed, then shows both links", async () => {
    const user = userEvent.setup();
    const onAccessChange = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <LessonAccessControls
        workspace={workspace("public")}
        onAccessChange={onAccessChange}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Copy public lesson link" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy student quiz link" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Draft" }));

    expect(onAccessChange).not.toHaveBeenCalled();
    expect(
      screen.getByText(
        "Draft turns off the lesson link and the quiz link. Anyone using them will lose access.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Switch to draft" }));
    expect(onAccessChange).toHaveBeenCalledWith("draft");

    rerender(
      <LessonAccessControls
        workspace={workspace("draft")}
        onAccessChange={onAccessChange}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Copy student quiz link" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a sample lesson public with only the lesson link", () => {
    render(
      <LessonAccessControls
        workspace={workspace("draft", { isSample: true, questions: [] })}
        onAccessChange={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("group", { name: "Who can open this lesson" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Public")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Copy public lesson link" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Copy student quiz link" }),
    ).not.toBeInTheDocument();
  });
});
