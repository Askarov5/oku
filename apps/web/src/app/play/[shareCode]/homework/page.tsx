"use client";

import { useParams } from "next/navigation";
import type { ReactElement } from "react";
import { Suspense } from "react";
import { StudentQuizPage } from "@/components/lessons/student-quiz-page";

const StudentHomeworkPlayPage = (): ReactElement => {
  const params = useParams<{ shareCode: string }>();
  return <StudentQuizPage placement="homework" shareCode={params.shareCode} />;
};

const HomeworkPage = (): ReactElement => (
  <Suspense
    fallback={
      <p className="p-8 text-sm text-[var(--text-secondary)]">Loading homework…</p>
    }
  >
    <StudentHomeworkPlayPage />
  </Suspense>
);

export default HomeworkPage;
