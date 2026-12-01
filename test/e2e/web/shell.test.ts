import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "../axe.ts";
import { signInAs } from "../sign-in-as.ts";

test("a signed-in reader sees the shell with its navigation", async ({
  page,
}) => {
  await signInAs(page, "bt-test-alice");

  const nav = page.getByRole("navigation", { name: "Main" });
  for (const label of ["Shelf", "Search", "Settings"]) {
    await expect(nav.getByRole("link", { name: label })).toBeVisible();
  }
  await expect(page).not.toHaveURL(/\/sign-in$/);
  await expectNoAxeViolations(page);
});

test("the signed-in column uses the phone's width", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, "bt-test-alice");

  const main = await page.getByRole("main").boundingBox();
  expect(main?.width ?? 0).toBeGreaterThan(300);
});

test("all five tabs fit a 390px phone without sideways scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAs(page, "bt-test-alice");
  await page.goto("/activity");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveCount(5);
  const doc = await page.evaluate<number>(
    "document.documentElement.scrollWidth",
  );
  const view = await page.evaluate<number>(
    "document.documentElement.clientWidth",
  );
  const list = await page.evaluate<number[]>(
    "(() => { const l = document.querySelector('nav[aria-label=Main] ul'); return [l.scrollWidth, l.clientWidth]; })()",
  );
  expect(doc).toBeLessThanOrEqual(view);
  expect(list[0]).toBeLessThanOrEqual(list[1] ?? 0);
  const last = await nav.getByRole("link", { name: "Settings" }).boundingBox();
  expect((last?.x ?? 0) + (last?.width ?? 0)).toBeLessThanOrEqual(390);
  await expectNoAxeViolations(page);
});

test("settings opens from the navigation", async ({ page }) => {
  await signInAs(page, "bt-test-alice");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Settings" })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings", exact: true }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
});

test("the header shows the reader's avatar and a menu with Sign out", async ({
  page,
}) => {
  await signInAs(page, "bt-test-alice");

  const trigger = page
    .getByRole("banner")
    .getByRole("button", { name: "Account menu" });
  await expect(trigger).toBeVisible();
  await expectNoAxeViolations(page);

  await trigger.focus();
  await page.keyboard.press("Enter");
  const signOut = page.getByRole("menuitem", { name: "Sign out" });
  await expect(signOut).toBeVisible();
  await expectNoAxeViolations(page);

  await page.keyboard.press("Escape");
  await expect(signOut).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});

const precacheNames = async (page: Page) =>
  (await page.evaluate<string[]>("caches.keys()")).filter((name) =>
    name.includes("precache"),
  );

test("signing out keeps the service worker precache so the app shell opens offline", async ({
  page,
}) => {
  await signInAs(page, "bt-test-alice");
  await page.evaluate("navigator.serviceWorker.ready");
  await expect.poll(async () => (await precacheNames(page)).length).toBe(1);

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Account menu" })
    .click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  expect(await precacheNames(page)).toHaveLength(1);
});
