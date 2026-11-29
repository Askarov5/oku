import { expect, type Locator } from "@playwright/test";
import { BasePage } from "./base.page";

export interface MaterialUpload {
  name: string;
  description: string;
  zipPath: string;
}

export class AdminMaterialsPage extends BasePage {
  async signIn(token: string): Promise<void> {
    await this.open("/admin/materials");
    const tokenField = this.page.locator("#admin-token");
    const heading = this.page.getByRole("heading", { name: "Teaching materials" });
    await expect(tokenField.or(heading)).toBeVisible();
    if (await tokenField.isVisible()) {
      await tokenField.fill(token);
      await this.page.getByTestId("admin-token-submit").click();
    }
    await expect(heading).toBeVisible();
    await expect(tokenField).toHaveCount(0);
  }

  async uploadBundle(input: MaterialUpload): Promise<void> {
    await this.page.getByRole("button", { name: "New" }).click();
    await this.page.getByRole("textbox", { name: "Name" }).fill(input.name);
    await this.page.getByRole("textbox", { name: "Description" }).fill(input.description);
    await this.page.getByLabel("Bundle zip").setInputFiles(input.zipPath);
    await this.page.getByRole("button", { name: "Create draft" }).click();
  }

  async expectDraft(name: string): Promise<void> {
    await expect(this.page.getByRole("status")).toHaveText("Material created as a draft.");
    await expect(this.row(name)).toHaveAttribute("aria-current", "true");
    await expect(this.page.getByRole("heading", { name: "Edit material" })).toBeVisible();
    await expect(
      this.page.frameLocator(`iframe[title="${name}"]`).getByText("The mass swings."),
    ).toBeVisible();
  }

  async publish(name: string): Promise<void> {
    await this.page.getByLabel("Status").selectOption("published");
    await this.page.getByRole("button", { name: "Save material" }).click();
    await expect(this.page.getByRole("status")).toHaveText("Material saved.");
    await expect(this.row(name)).toContainText("published");
  }

  async deleteMaterial(name: string): Promise<void> {
    await this.page.getByRole("button", { name: `Actions for ${name}` }).click();
    await this.page.getByRole("menuitem", { name: "Delete" }).click();
    await this.page.getByRole("menuitem", { name: `Delete ${name}` }).click();
    await expect(this.page.getByRole("status")).toHaveText(`Deleted ${name}.`);
    await expect(this.row(name)).toHaveCount(0);
  }

  async expectBundleRejected(message: string): Promise<void> {
    await expect(this.page.getByRole("status")).toContainText(message);
    await expect(this.page.getByRole("heading", { name: "New material" })).toBeVisible();
    await expect(this.page.getByRole("button", { name: "Create draft" })).toBeEnabled();
  }

  /** Drops a row left behind when create stored metadata and then rejected the zip. */
  async removeIfPresent(name: string): Promise<void> {
    await this.page.reload();
    const heading = this.page.getByRole("heading", { name: "Teaching materials" });
    const tokenField = this.page.locator("#admin-token");
    await expect(tokenField.or(heading)).toBeVisible();
    if (await tokenField.isVisible()) return;
    if ((await this.row(name).count()) === 0) return;
    await this.deleteMaterial(name);
  }

  private row(name: string): Locator {
    return this.page.getByRole("button", { name: new RegExp(`^${escapeRegExp(name)}`) });
  }
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
