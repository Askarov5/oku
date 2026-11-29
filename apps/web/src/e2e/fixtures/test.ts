import { test as base, expect } from "@playwright/test";
import { AdminLibraryPage } from "../pages/admin-library.page";
import { LessonViewerPage } from "../pages/lesson-viewer.page";
import { LessonsStudioPage } from "../pages/lessons-studio.page";
import { QuizPage } from "../pages/quiz.page";

interface PageFixtures {
  adminLibrary: AdminLibraryPage;
  lessonsStudio: LessonsStudioPage;
  lessonViewer: LessonViewerPage;
  quiz: QuizPage;
}

export const test = base.extend<PageFixtures>({
  adminLibrary: async ({ page }, use) => {
    await use(new AdminLibraryPage(page));
  },
  lessonsStudio: async ({ page }, use) => {
    await use(new LessonsStudioPage(page));
  },
  lessonViewer: async ({ page }, use) => {
    await use(new LessonViewerPage(page));
  },
  quiz: async ({ page }, use) => {
    await use(new QuizPage(page));
  },
});

export { expect };
