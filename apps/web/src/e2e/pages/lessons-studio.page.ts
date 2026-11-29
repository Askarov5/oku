import { expect } from "@playwright/test";
import { BasePage } from "./base.page";

export class LessonsStudioPage extends BasePage {
  async registerTeacher(): Promise<void> {
    await this.registerAccount("teacher");
  }

  async expectStudio(): Promise<void> {
    await expect(
      this.page.getByRole("heading", { name: "Build a lesson" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("heading", { name: "Teacher sign-in" }),
    ).toHaveCount(0);
  }
}
