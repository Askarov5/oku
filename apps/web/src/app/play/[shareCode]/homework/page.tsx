"use client";

import { useParams } from "next/navigation";
import type { ReactElement } from "react";
import { StudentQuizPage } from "@/components/lessons/student-quiz-page";

const StudentHomeworkPlayPage = (): ReactElement => {
  const params = useParams<{ shareCode: string }>();
  return <StudentQuizPage placement="homework" shareCode={params.shareCode} />;
};

export default StudentHomeworkPlayPage;
