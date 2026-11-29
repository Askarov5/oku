"use client";

import { useParams } from "next/navigation";
import type { ReactElement } from "react";
import { StudentQuizPage } from "@/components/lessons/student-quiz-page";

const StudentQuizPlayPage = (): ReactElement => {
  const params = useParams<{ shareCode: string }>();
  return <StudentQuizPage placement="live" shareCode={params.shareCode} />;
};

export default StudentQuizPlayPage;
