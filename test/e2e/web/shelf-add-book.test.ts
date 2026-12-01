import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "../axe.ts";
import { signInAs } from "../sign-in-as.ts";
import { routeStack, seedBook } from "../web-stack.ts";

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("a shelf that already has a book still links to Add a book", async ({
  page,
}) => {
  const book = await seedBook(
    "bt-test-alice",
    `Invented Shelf Entry ${crypto.randomUUID()}`,
  );
  try {
    await routeStack(page);
    await signInAs(page, "bt-test-alice");
    await page.goto("/");
    await expect(
      page.getByRole("heading", { level: 1, name: "Shelf" }),
    ).toBeVisible();
    await expectNoAxeViolations(page);

    await page.getByRole("link", { name: "Add a book" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/books\/new$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Add a book" }),
    ).toBeVisible();
    await expectNoAxeViolations(page);
  } finally {
    await book.remove();
  }
});

test("the empty shelf Add a book link routes without a page load", async ({
  page,
}) => {
  await routeStack(page);
  await signInAs(page, "bt-test-bob");
  await page.goto("/");
  await expect(
    page.getByText("Your shelf is empty. Add the book you are reading now."),
  ).toBeVisible();
  await expectNoAxeViolations(page);

  await page.evaluate(() => {
    (window as unknown as { routed: boolean }).routed = true;
  });
  await page.getByRole("link", { name: "Add a book" }).click();
  await expect(page).toHaveURL(/\/books\/new$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Add a book" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { routed?: boolean }).routed,
    ),
  ).toBe(true);
  await expectNoAxeViolations(page);
});
