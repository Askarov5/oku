import { expect } from "@playwright/test";
import { BasePage } from "./base.page";

const SAMPLE_TITLE = "Kinetic Energy: The Physics of a Free Kick";

export class LessonViewerPage extends BasePage {
  async expectSample(): Promise<void> {
    await expect(
      this.page.getByRole("main").getByRole("heading", { name: SAMPLE_TITLE }),
    ).toBeVisible();
    await expect(this.page.getByRole("tab", { name: "Slides" })).toBeVisible();
    await expect(this.page.getByText("Kinetic Energy of a Free Kick").first()).toBeVisible();
  }

  async takeQuiz(): Promise<void> {
    await this.page.getByTestId("lesson-take-quiz").click();
    await expect(this.page).toHaveURL(/\/play\/ek-soccer-9a$/);
  }
}
