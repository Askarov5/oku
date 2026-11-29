import { expect } from "@playwright/test";
import { BasePage } from "./base.page";

export class AdminLibraryPage extends BasePage {
  async signIn(token: string): Promise<void> {
    await this.open("/admin/library");
    await this.page.locator("#admin-token").fill(token);
    await this.page.getByTestId("admin-token-submit").click();
  }

  async expectShelf(): Promise<void> {
    await expect(
      this.page.getByPlaceholder("Title, author, or subject"),
    ).toBeVisible();
    await expect(this.page.locator("#admin-token")).toHaveCount(0);
  }
}
