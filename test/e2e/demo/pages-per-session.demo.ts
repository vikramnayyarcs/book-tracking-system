import { expect, test } from "@playwright/test";
import { signInAs } from "../sign-in-as.ts";
import { routeStack, seedBook, seedPageSessions } from "../web-stack.ts";

test("demo: see pages per session on the activity page", async ({ page }) => {
  const book = await seedBook(
    "bt-test-alice",
    `Invented Lantern Atlas ${Date.now()}`,
  );
  try {
    await seedPageSessions("bt-test-alice", book.id, [
      [1, 12],
      [13, 40],
      [41, 45],
      [46, 80],
    ]);
    await routeStack(page);
    await signInAs(page, "bt-test-alice");
    await page.goto("/activity");
    const heading = page.getByRole("heading", { name: "Pages per session" });
    await expect(heading).toBeVisible();
    await heading.scrollIntoViewIfNeeded();
    await page.getByText("Show pages per session as a table").click();
    await expect(
      page.getByRole("columnheader", { name: "Pages" }),
    ).toBeVisible();
  } finally {
    await book.remove();
  }
});
