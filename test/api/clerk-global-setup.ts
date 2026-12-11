import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ClerkCache } from "./clerk-cache.ts";

export default function setup() {
  const directory = mkdtempSync(join(tmpdir(), "bt-clerk-"));
  const file = join(directory, "cache.json");
  const empty: ClerkCache = { requests: 0, users: {} };
  writeFileSync(file, JSON.stringify(empty));
  process.env["BT_CLERK_CACHE_FILE"] = file;
  return () => {
    const cache = JSON.parse(readFileSync(file, "utf8")) as ClerkCache;
    console.log(
      `Clerk requests this run: ${cache.requests} for ${Object.keys(cache.users).length} users`,
    );
    rmSync(directory, { recursive: true, force: true });
  };
}
