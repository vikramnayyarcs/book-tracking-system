import { expect, test } from "@playwright/test";
import {
  deleteClerkUser,
  ensureUser,
  freshSessionTokenFor,
} from "../../api/clerk.ts";
import { signInAs } from "../sign-in-as.ts";
import { apiBase, gatewaySecret, routeStack } from "../web-stack.ts";

test("demo: delete your account", async ({ page }) => {
  const reader = `bt-test-del-demo-${crypto.randomUUID().slice(0, 8)}`;
  const userId = await ensureUser(reader);
  try {
    const { token } = await freshSessionTokenFor(reader);
    await routeStack(page);
    await signInAs(page, reader);
    await page.route(`${apiBase}/v1/me`, async (route) => {
      if (route.request().method() !== "DELETE") {
        await route.fallback();
        return;
      }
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
    });
    await page.goto("/settings");
    await expect(
      page.getByRole("heading", { name: "Delete your account" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Delete my account" }).click();
    await expect(
      page.getByRole("button", { name: "Export your data first" }),
    ).toBeVisible();
    await page.getByLabel("Type delete to confirm").pressSequentially("delete");
    await page
      .getByRole("button", { name: "Delete my account for good" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Your account is deleted" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/sign-in/);
  } finally {
    await deleteClerkUser(userId);
  }
});
