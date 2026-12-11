import {
  countRequest,
  forgetUserId,
  isTokenUsable,
  readCache,
  updateUser,
} from "./clerk-cache.ts";

const clerk = "https://api.clerk.com/v1";

const secretKey = process.env["CLERK_SECRET_KEY"] ?? "";

const request = async (path: string, init: RequestInit = {}) => {
  countRequest();
  const response = await fetch(`${clerk}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${secretKey}`,
      "content-type": "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(
      `Clerk ${init.method ?? "GET"} ${path} returned ${response.status}`,
    );
  }
  return (await response.json()) as unknown;
};

const lookupOrCreateUser = async (externalId: string) => {
  const found = (await request(
    `/users?external_id=${encodeURIComponent(externalId)}`,
  )) as { id: string }[];
  const existing = found[0];
  if (existing !== undefined) {
    return existing.id;
  }
  const created = (await request("/users", {
    method: "POST",
    body: JSON.stringify({
      external_id: externalId,
      email_address: [`${externalId}@example.com`],
      skip_password_checks: true,
      skip_password_requirement: true,
    }),
  })) as { id: string };
  return created.id;
};

export const ensureUser = async (externalId: string) => {
  const cached = readCache().users[externalId];
  if (cached !== undefined) {
    return cached.userId;
  }
  const userId = await lookupOrCreateUser(externalId);
  updateUser(externalId, { userId });
  return userId;
};

export const sessionTokenFor = async (externalId: string) => {
  const userId = await ensureUser(externalId);
  const cached = readCache().users[externalId];
  if (
    cached?.token !== undefined &&
    isTokenUsable(cached.token, Date.now() / 1000)
  ) {
    return { userId, token: cached.token };
  }
  let sessionId = cached?.sessionId;
  if (sessionId === undefined) {
    const session = (await request("/sessions", {
      method: "POST",
      body: JSON.stringify({ user_id: userId }),
    })) as { id: string };
    sessionId = session.id;
  }
  const token = (await request(`/sessions/${sessionId}/tokens`, {
    method: "POST",
    body: "{}",
  })) as { jwt: string };
  updateUser(externalId, { sessionId, token: token.jwt });
  return { userId, token: token.jwt };
};

const frontendFromPublishableKey = (key: string | undefined) => {
  const encoded = key?.split("_")[2];
  return encoded === undefined
    ? ""
    : `https://${atob(encoded).replace(/\$$/, "")}`;
};

const frontendApi =
  process.env["CLERK_ISSUER"] ??
  process.env["DEV_CLERK_FRONTEND_API_URL"] ??
  frontendFromPublishableKey(process.env["CLERK_PUBLISHABLE_KEY"]);

const frontend = async (
  path: string,
  query: URLSearchParams,
  body?: URLSearchParams,
) => {
  countRequest();
  const response = await fetch(`${frontendApi}/v1${path}?${query}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    ...(body === undefined ? {} : { body }),
  });
  if (!response.ok) {
    throw new Error(
      `Clerk frontend POST ${path} returned ${response.status} (retry-after ${response.headers.get("retry-after") ?? "none"})`,
    );
  }
  return (await response.json()) as unknown;
};

export const freshSessionTokenFor = async (externalId: string) => {
  const userId = await ensureUser(externalId);
  const { token: ticket } = (await request("/sign_in_tokens", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, expires_in_seconds: 60 }),
  })) as { token: string };
  const { token: testingToken } = (await request("/testing_tokens", {
    method: "POST",
    body: "{}",
  })) as { token: string };
  const { id: devBrowser } = (await frontend(
    "/dev_browser",
    new URLSearchParams(),
  )) as {
    id: string;
  };
  const signIn = (await frontend(
    "/client/sign_ins",
    new URLSearchParams({
      __clerk_db_jwt: devBrowser,
      __clerk_testing_token: testingToken,
    }),
    new URLSearchParams({ strategy: "ticket", ticket }),
  )) as {
    client: { sessions: { last_active_token: { jwt: string } }[] };
  };
  const token = signIn.client.sessions[0]?.last_active_token.jwt;
  if (token === undefined) {
    throw new Error("Clerk ticket sign-in returned no session");
  }
  return { userId, token };
};

export const clerkUserExists = async (userId: string) => {
  countRequest();
  const response = await fetch(`${clerk}/users/${userId}`, {
    headers: { authorization: `Bearer ${secretKey}` },
  });
  if (response.status !== 200) {
    forgetUserId(userId);
  }
  return response.status === 200;
};

export const deleteClerkUser = async (userId: string) => {
  countRequest();
  forgetUserId(userId);
  await fetch(`${clerk}/users/${userId}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${secretKey}` },
  });
};
