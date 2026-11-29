import type { Page } from "@playwright/test";

type AccountRole = "teacher" | "student";

export class BasePage {
  constructor(protected readonly page: Page) {}

  async open(path: string): Promise<void> {
    await this.page.goto(path);
  }

  protected async registerAccount(role: AccountRole): Promise<void> {
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await this.page
      .getByRole("group", { name: "Account mode" })
      .getByRole("button", { name: "Create account" })
      .click();
    await this.page.locator("#auth-display-name").fill(`E2E ${role}`);
    await this.page.locator("#auth-username").fill(`e2e-${role}-${stamp}`);
    await this.page.locator("#auth-password").fill("e2e-pass-1");
    await this.page.getByTestId("auth-submit").click();
  }
}
