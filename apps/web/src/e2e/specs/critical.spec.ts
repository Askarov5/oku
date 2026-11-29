import { expect, test } from "../fixtures/test";

const adminToken = process.env.ADMIN_TOKEN ?? "dev-admin-token";

test("admin library gate accepts the admin token", async ({ adminLibrary }) => {
  await adminLibrary.signIn(adminToken);
  await adminLibrary.expectShelf();
});

test("teacher can register and open the studio", async ({ lessonsStudio }) => {
  await lessonsStudio.open("/lessons");
  await lessonsStudio.registerTeacher();
  await lessonsStudio.expectStudio();
});

test("public sample lesson links to the quiz", async ({ lessonViewer }) => {
  await lessonViewer.open("/lesson/ek-soccer-9a");
  await lessonViewer.expectSample();
  await lessonViewer.takeQuiz();
});

test("student can finish the sample live quiz", async ({ quiz }) => {
  await quiz.open("/play/ek-soccer-9a");
  await quiz.registerStudent();
  await quiz.start();
  await quiz.answerLiveSample();
  await quiz.expectComplete("Quiz complete");
});

test("student can finish the sample homework", async ({ quiz }) => {
  await quiz.open("/play/ek-soccer-9a/homework");
  await quiz.registerStudent();
  await quiz.start();
  await quiz.answerHomeworkSample();
  await quiz.expectComplete("Homework complete");
});

test("unknown quiz code shows an empty state", async ({ quiz }) => {
  await quiz.open("/play/not-a-real-code");
  await expect(quiz.missing).toContainText("Quiz code not found");
  await expect(
    quiz.missing.getByRole("link", { name: "Try the sample quiz" }),
  ).toBeVisible();
});
