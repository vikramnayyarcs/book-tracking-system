import { expect, test } from "@playwright/test";
import { expectNoAxeViolations } from "../axe.ts";
import { signInAs } from "../sign-in-as.ts";
import {
  apiBase,
  removeBooksTitled,
  routeStack,
  seedHeaders,
} from "../web-stack.ts";

const titles: string[] = [];
const newTitle = (label: string) => {
  const title = `Invented Later ${label} ${crypto.randomUUID()}`;
  titles.push(title);
  return title;
};

const seedWanted = async (externalId: string, title: string) => {
  const response = await fetch(`${apiBase}/v1/books`, {
    method: "POST",
    headers: await seedHeaders(externalId),
    body: JSON.stringify({
      title,
      author: "Invented Author",
      status: "want_to_read",
      heardFrom: "recommended by an invented neighbour",
    }),
  });
  return (await response.json()) as { id: string };
};

test.afterAll(async () => {
  for (const title of titles) {
    await removeBooksTitled("bt-test-alice", title);
    await removeBooksTitled("bt-test-bob", title);
  }
});

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test("add a want-to-read book, find it on the shelf tab and start reading", async ({
  page,
}) => {
  const title = newTitle("Main");
  await routeStack(page);
  await signInAs(page, "bt-test-alice");
  await page.goto("/books/new");
  await page.getByRole("button", { name: "Enter the details myself" }).click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByText("Want to read", { exact: true }).click();
  await page
    .getByLabel("Where did you hear of it? (optional)")
    .fill("seen in an invented bookshop");
  await expectNoAxeViolations(page);
  await page.getByRole("button", { name: "Add to want to read" }).click();

  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expect(
    page.getByText("Heard: seen in an invented bookshop"),
  ).toBeVisible();
  await expectNoAxeViolations(page);

  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Shelf" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  await page
    .locator("label")
    .filter({ hasText: /^Want to read \(/ })
    .click();
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: `Start reading ${title}` }).click();
  await page
    .locator("label")
    .filter({ hasText: /^Shelf$/ })
    .click();
  await expect(
    page.getByRole("link", { name: title, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Reading", exact: true }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
});

test("start reading from the book page works with the keyboard", async ({
  page,
}) => {
  const title = newTitle("Keyboard");
  const book = await seedWanted("bt-test-alice", title);
  await routeStack(page);
  await signInAs(page, "bt-test-alice");
  await page.goto(`/books/${book.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await expectNoAxeViolations(page);

  await page.getByRole("button", { name: "Start reading" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Finish book" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start reading" })).toHaveCount(
    0,
  );
  await expectNoAxeViolations(page);
});

test("an empty want-to-read tab says what to do", async ({ page }) => {
  const title = newTitle("Bob");
  await routeStack(page);
  await signInAs(page, "bt-test-bob");
  await page.goto("/books/new");
  await page.getByRole("button", { name: "Enter the details myself" }).click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByRole("button", { name: "Add to shelf" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();
  await page.goto("/");
  await page
    .locator("label")
    .filter({ hasText: /^Want to read \(/ })
    .click();
  await expect(
    page.getByText("No books to read later. Add one and choose Want to read."),
  ).toBeVisible();
  await expectNoAxeViolations(page);
});

test("a failed start shows the message and offline turns the button off", async ({
  page,
  context,
}) => {
  const title = newTitle("Error");
  const book = await seedWanted("bt-test-alice", title);
  await routeStack(page);
  await signInAs(page, "bt-test-alice");
  await page.goto(`/books/${book.id}`);
  await expect(
    page.getByRole("heading", { level: 1, name: title }),
  ).toBeVisible();

  await page.route(`**/v1/books/${book.id}`, async (route) => {
    if (route.request().method() === "PATCH") {
      await route.fulfill({
        status: 500,
        contentType: "application/problem+json",
        headers: { "access-control-allow-origin": "*" },
        body: JSON.stringify({
          title: "Could not save the change",
          status: 500,
        }),
      });
      return;
    }
    await route.fallback();
  });
  await page.getByRole("button", { name: "Start reading" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expectNoAxeViolations(page);

  await context.setOffline(true);
  await expect(
    page.getByText("Offline. Starting a book needs a connection."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start reading" }),
  ).toBeDisabled();
  await expectNoAxeViolations(page);
});

test("another reader never sees a want-to-read book", async ({ page }) => {
  const title = newTitle("Private");
  await seedWanted("bt-test-alice", title);
  await routeStack(page);
  await signInAs(page, "bt-test-bob");
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Shelf" }),
  ).toBeVisible();
  await page
    .locator("label")
    .filter({ hasText: /^Want to read \(/ })
    .click();
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);
  await expectNoAxeViolations(page);
});
