"use client";

import { useParams } from "next/navigation";
import type { ReactElement } from "react";
import { Suspense } from "react";
import { StudentQuizPage } from "@/components/lessons/student-quiz-page";

const StudentQuizPlayPage = (): ReactElement => {
  const params = useParams<{ shareCode: string }>();
  return <StudentQuizPage placement="live" shareCode={params.shareCode} />;
};

const PlayPage = (): ReactElement => (
  <Suspense
    fallback={
      <p className="p-8 text-sm text-[var(--text-secondary)]">Loading quiz…</p>
    }
  >
    <StudentQuizPlayPage />
  </Suspense>
);

export default PlayPage;
