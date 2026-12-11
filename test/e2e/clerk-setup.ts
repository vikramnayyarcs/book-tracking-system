import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { clerkSetup } from "@clerk/testing/playwright";

export default async function globalSetup() {
  const missing = [
    "DEV_CLERK_PUBLISHABLE_KEY",
    "CLERK_PUBLISHABLE_KEY",
    "CLERK_SECRET_KEY",
  ].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Web E2E tests need ${missing.join(", ")}; without them the app shows the "not set up" fallback instead of sign-in.`,
    );
  }
  const directory = mkdtempSync(join(tmpdir(), "bt-clerk-"));
  const file = join(directory, "cache.json");
  writeFileSync(file, JSON.stringify({ requests: 0, users: {} }));
  process.env["BT_CLERK_CACHE_FILE"] = file;
  await clerkSetup();
  return () => {
    const cache = JSON.parse(readFileSync(file, "utf8")) as {
      requests: number;
      users: object;
    };
    console.log(
      `Clerk requests this run: ${cache.requests} for ${Object.keys(cache.users).length} users`,
    );
    rmSync(directory, { recursive: true, force: true });
  };
}
