import { expect, test } from "@playwright/test";
import { signInAs } from "../sign-in-as.ts";
import { removeBooksTitled, routeStack } from "../web-stack.ts";

test("demo: save a book to read later and start it", async ({ page }) => {
  const title = `Invented Lantern Almanac ${Date.now()}`;
  try {
    await routeStack(page);
    await signInAs(page, "bt-test-alice");
    await page.goto("/books/new");
    await page
      .getByRole("button", { name: "Enter the details myself" })
      .click();
    await page.getByLabel("Title", { exact: true }).fill(title);
    await page.getByText("Want to read", { exact: true }).click();
    await page
      .getByLabel("Where did you hear of it? (optional)")
      .fill("recommended by an invented friend");
    await page.getByRole("button", { name: "Add to want to read" }).click();
    await expect(
      page.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();

    await page.goto("/");
    await page
      .locator("label")
      .filter({ hasText: /^Want to read \(/ })
      .click();
    await expect(page.getByRole("link", { name: title })).toBeVisible();
    await page.getByRole("button", { name: `Start reading ${title}` }).click();
    await page
      .locator("label")
      .filter({ hasText: /^Shelf$/ })
      .click();
    await expect(
      page.getByRole("link", { name: title, exact: true }),
    ).toBeVisible();
    await page.unrouteAll({ behavior: "ignoreErrors" });
  } finally {
    await removeBooksTitled("bt-test-alice", title);
  }
});
