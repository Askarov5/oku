import { expect, type Locator } from "@playwright/test";
import { BasePage } from "./base.page";

const EXPLANATION = "Kinetic energy depends on mass and the square of speed.";

export class QuizPage extends BasePage {
  get missing(): Locator {
    return this.page.getByTestId("quiz-missing");
  }

  get complete(): Locator {
    return this.page.getByTestId("quiz-complete");
  }

  async registerStudent(): Promise<void> {
    await this.registerAccount("student");
  }

  async start(): Promise<void> {
    await this.page.getByTestId("quiz-start").click();
  }

  async answerLiveSample(): Promise<void> {
    for (const choiceId of ["q1-a", "q2-b", "q3-c"]) {
      await this.page.getByTestId(`quiz-choice-${choiceId}`).click();
      await this.page.getByTestId("quiz-next").click();
    }
    await this.page.getByTestId("quiz-choice-true").click();
    await this.page.getByTestId("quiz-next").click();
  }

  async answerHomeworkSample(): Promise<void> {
    await this.page.getByTestId("quiz-numeric").fill("14");
    await this.explain();
    await this.submitAndAdvance();

    await this.page.getByTestId("quiz-choice-hw2-a").click();
    await this.explain();
    await this.submitAndAdvance();

    await this.page.getByTestId("quiz-choice-true").click();
    await this.explain();
    await this.submitAndAdvance();

    for (const choiceId of ["hw4-a", "hw4-b", "hw4-d"]) {
      await this.page.getByTestId(`quiz-choice-${choiceId}`).check();
    }
    await this.explain();
    await this.submitAndAdvance();

    await this.pair("Mass", "kg");
    await this.pair("Speed", "m/s");
    await this.pair("Kinetic energy", "J");
    await this.explain();
    await this.submitAndAdvance();

    await this.arrange(["i1", "i2", "i3"]);
    await this.explain();
    await this.submitAndAdvance();
  }

  async expectComplete(title: string): Promise<void> {
    await expect(this.complete).toContainText(title);
  }

  private async explain(): Promise<void> {
    await this.page.getByTestId("quiz-explanation").fill(EXPLANATION);
  }

  private async submitAndAdvance(): Promise<void> {
    await this.page.getByRole("button", { name: "Submit answer" }).click();
    await this.page.getByTestId("quiz-next").click();
  }

  private async pair(prompt: string, option: string): Promise<void> {
    const prompts = this.page.getByRole("list", { name: "Prompts" });
    const options = this.page.getByRole("list", { name: "Options" });
    await prompts.getByText(prompt, { exact: true }).click();
    await options.getByText(option, { exact: true }).click();
  }

  private async arrange(ids: string[]): Promise<void> {
    const rows = this.page.locator("[data-testid^='quiz-order-']");
    await expect(rows).toHaveCount(ids.length);
    for (let target = 0; target < ids.length; target += 1) {
      const id = ids[target];
      if (!id) continue;
      for (let guard = 0; guard < ids.length + 2; guard += 1) {
        const currentIds = await rows.evaluateAll((elements) =>
          elements.map((element) =>
            (element.getAttribute("data-testid") ?? "").replace("quiz-order-", ""),
          ),
        );
        const current = currentIds.indexOf(id);
        if (current === target) break;
        const direction = current > target ? "Move up" : "Move down";
        const position = this.page
          .getByTestId(`quiz-order-${id}`)
          .locator("span")
          .first();
        const before = await position.innerText();
        await this.page
          .getByTestId(`quiz-order-${id}`)
          .getByRole("button", { name: direction })
          .click();
        await expect(position).not.toHaveText(before);
      }
    }
  }
}
