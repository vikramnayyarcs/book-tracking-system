import { expect, test, type Page, type Route } from "@playwright/test";
import {
  clerkUserExists,
  deleteClerkUser,
  ensureUser,
  freshSessionTokenFor,
} from "../../api/clerk.ts";
import { expectNoAxeViolations } from "../axe.ts";
import { signInAs } from "../sign-in-as.ts";
import {
  apiBase,
  fulfillJson,
  gatewaySecret,
  routeStack,
} from "../web-stack.ts";

const suffix = crypto.randomUUID().slice(0, 8);
const reader = `bt-test-del-${suffix}`;
const spawned: string[] = [];

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" });
});

test.afterAll(async () => {
  for (const userId of spawned) {
    await deleteClerkUser(userId);
  }
});

const openSection = async (page: Page) => {
  spawned.push(await ensureUser(reader));
  await routeStack(page);
  await signInAs(page, reader);
  await page.goto("/settings");
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete my account" }).click();
};

const confirm = async (page: Page, word = "delete") => {
  await page.getByLabel("Type delete to confirm").fill(word);
};

const deleteButton = (page: Page) =>
  page.getByRole("button", { name: "Delete my account for good" });

const problem = (route: Route, status: number, code: string, title: string) =>
  fulfillJson(route, status, { type: "about:blank", title, status, code });

const onDelete =
  (handler: (route: Route) => Promise<void>) => async (route: Route) => {
    if (route.request().method() !== "DELETE") {
      await route.fallback();
      return;
    }
    await handler(route);
  };

test("the confirm button stays off until the word is typed", async ({
  page,
}) => {
  await openSection(page);
  await expect(deleteButton(page)).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Export your data first" }),
  ).toBeVisible();
  await expectNoAxeViolations(page);
  await confirm(page, "dele");
  await expect(deleteButton(page)).toBeDisabled();
  await confirm(page);
  await expect(deleteButton(page)).toBeEnabled();
  await expectNoAxeViolations(page);
});

test("keeping the account closes the steps", async ({ page }) => {
  await openSection(page);
  await page.getByRole("button", { name: "Keep my account" }).click();
  await expect(
    page.getByRole("button", { name: "Delete my account" }),
  ).toBeVisible();
});

test("export first downloads the zip", async ({ page }) => {
  await openSection(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export your data first" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  await expect(page.getByText("Your export was downloaded.")).toBeVisible();
});

test("the reader deletes the account with the keyboard and lands on sign-in", async ({
  page,
}) => {
  await openSection(page);
  const { token, userId } = await freshSessionTokenFor(reader);
  await page.route(
    `${apiBase}/v1/me`,
    onDelete(async (route) => {
      const response = await route.fetch({
        headers: {
          ...route.request().headers(),
          authorization: `Bearer ${token}`,
          "x-gateway-secret": gatewaySecret,
        },
      });
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "access-control-allow-origin": "http://localhost:4173",
        },
      });
    }),
  );
  const t0 = Date.now();
  page.on("console", (m) =>
    console.log("DIAG console", m.type(), m.text().slice(0, 200)),
  );
  page.on("pageerror", (e) =>
    console.log("DIAG pageerror", String(e).slice(0, 200)),
  );
  page.on("requestfailed", (r) =>
    console.log(
      "DIAG failed",
      r.method(),
      r.url().slice(0, 80),
      r.failure()?.errorText,
    ),
  );
  page.on("response", (r) =>
    console.log(
      "DIAG resp",
      r.request().method(),
      r.status(),
      r.url().slice(0, 80),
      Date.now() - t0,
    ),
  );
  page.on("framenavigated", (f) =>
    console.log("DIAG nav", f.url(), Date.now() - t0),
  );
  await confirm(page);
  await page.keyboard.press("Enter");
  try {
    await expect(page).toHaveURL(/\/sign-in\?deleted=1$/);
  } catch (error) {
    console.log(
      "DIAG body",
      (await page.locator("main").innerText()).slice(0, 400),
      Date.now() - t0,
    );
    throw error;
  }
  await expect(page.getByRole("status")).toContainText(
    "Your account is deleted",
  );
  await expectNoAxeViolations(page);
  expect(await clerkUserExists(userId)).toBe(false);
});

test("the server limit shows a clear message", async ({ page }) => {
  await openSection(page);
  await page.route(
    `${apiBase}/v1/me`,
    onDelete((route) =>
      problem(
        route,
        429,
        "deletion_limit_reached",
        "Too many delete attempts today",
      ),
    ),
  );
  await confirm(page);
  await deleteButton(page).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Too many delete attempts today");
  await expect(alert).toContainText("Wait one day");
  await expectNoAxeViolations(page);
});

test("an API error shows a message and the reader can try again", async ({
  page,
}) => {
  await openSection(page);
  await page.route(
    `${apiBase}/v1/me`,
    onDelete((route) =>
      problem(route, 500, "internal_error", "Delete is down"),
    ),
  );
  await confirm(page);
  await deleteButton(page).click();
  await expect(page.getByRole("alert")).toContainText("Delete is down");
  await expectNoAxeViolations(page);
  await expect(deleteButton(page)).toBeEnabled();
});

test("a stale sign-in opens the Clerk check and a cancel deletes nothing", async ({
  page,
}) => {
  await openSection(page);
  await page.route(
    `${apiBase}/v1/me`,
    onDelete((route) =>
      problem(
        route,
        403,
        "reverification_required",
        "Sign in again to delete your account",
      ),
    ),
  );
  await confirm(page);
  await deleteButton(page).click();
  await expect(page.locator(".cl-modalContent")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alert")).toContainText("Nothing was deleted");
  await expectNoAxeViolations(page);
});

test("offline, the buttons are off with the reason", async ({
  page,
  context,
}) => {
  await openSection(page);
  await confirm(page);
  await context.setOffline(true);
  await expect(
    page.getByText("Deleting your account needs a connection."),
  ).toBeVisible();
  await expect(deleteButton(page)).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Export your data first" }),
  ).toBeDisabled();
  await expectNoAxeViolations(page);
});
