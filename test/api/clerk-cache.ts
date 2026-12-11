import { existsSync, readFileSync, writeFileSync } from "node:fs";

export type CachedUser = {
  userId: string;
  sessionId?: string;
  token?: string;
};

export type ClerkCache = {
  requests: number;
  users: Record<string, CachedUser>;
};

export const minimumRemainingSeconds = 20;

export const tokenExpiry = (jwt: string) => {
  const payload = jwt.split(".")[1];
  if (payload === undefined) {
    return 0;
  }
  const claims = JSON.parse(
    atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
  ) as { exp?: number };
  return claims.exp ?? 0;
};

export const isTokenUsable = (jwt: string, nowSeconds: number) =>
  tokenExpiry(jwt) - nowSeconds >= minimumRemainingSeconds;

const emptyCache = () => ({ requests: 0, users: {} }) satisfies ClerkCache;

const cachePath = () => process.env["BT_CLERK_CACHE_FILE"] ?? "";

const memory: ClerkCache = emptyCache();

export const readCache = () => {
  const path = cachePath();
  if (path === "" || !existsSync(path)) {
    return memory;
  }
  const cache: ClerkCache = JSON.parse(readFileSync(path, "utf8"));
  return cache;
};

export const writeCache = (cache: ClerkCache) => {
  const path = cachePath();
  if (path === "") {
    Object.assign(memory, cache);
    return;
  }
  writeFileSync(path, JSON.stringify(cache));
};

export const countRequest = () => {
  const cache = readCache();
  cache.requests += 1;
  writeCache(cache);
};

export const updateUser = (externalId: string, patch: Partial<CachedUser>) => {
  const cache = readCache();
  const current = cache.users[externalId];
  if (current === undefined && patch.userId === undefined) {
    throw new Error(`No cached Clerk user for ${externalId}`);
  }
  cache.users[externalId] = { ...current, ...patch } as CachedUser;
  writeCache(cache);
};

export const forgetUserId = (userId: string) => {
  const cache = readCache();
  for (const [externalId, user] of Object.entries(cache.users)) {
    if (user.userId === userId) {
      delete cache.users[externalId];
    }
  }
  writeCache(cache);
};
