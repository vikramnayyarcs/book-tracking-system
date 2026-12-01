import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sessionTokenFor } from "./clerk.ts";
import { call, expectMatchesContract } from "./harness.ts";

const admin = postgres(process.env["DATABASE_URL"] ?? "", {
  prepare: false,
  max: 1,
});

type TestUser = { userId: string; token: string };
let alice: TestUser;
let bob: TestUser;
const as = (user: TestUser) => ({ authorization: `Bearer ${user.token}` });

const clean = () =>
  admin`delete from app.books where title like 'Invented ai budget test%'`;

const setSpend = async (user: TestUser, inputTokens: number) => {
  await admin`
    insert into app.usage (user_id, month, ai_input_tokens, ai_output_tokens)
    values (${user.userId}, date_trunc('month', now() at time zone 'UTC')::date, ${inputTokens}, 0)
    on conflict (user_id, month) do update
      set ai_input_tokens = excluded.ai_input_tokens, ai_output_tokens = 0
  `;
};

const clearSpend = (user: TestUser) =>
  admin`delete from app.usage where user_id = ${user.userId}`;

beforeAll(async () => {
  alice = await sessionTokenFor("bt-test-alice");
  bob = await sessionTokenFor("bt-test-bob");
  await clean();
  await clearSpend(alice);
  await clearSpend(bob);
});

afterAll(async () => {
  await clean();
  await clearSpend(alice);
  await clearSpend(bob);
  await admin.end();
});

const detailOf = async (response: Response) =>
  ((await response.json()) as { detail: string }).detail;

describe("monthly AI spend budget", () => {
  it("refuses OCR, reflections and typed-note extraction over budget, and leaves another user alone", async () => {
    const book = await call("/books", {
      method: "POST",
      headers: as(alice),
      json: { title: "Invented ai budget test book" },
    });
    const bookId = ((await book.json()) as { id: string }).id;
    const sessionId = crypto.randomUUID();
    await call("/sessions", {
      method: "POST",
      headers: as(alice),
      json: {
        id: sessionId,
        bookId,
        date: "2026-03-01",
        noteText: "An invented note: routine is a form of attention.",
      },
    });
    await setSpend(alice, 100_000_000);

    const ocr = await call(`/quote-photos/${crypto.randomUUID()}/ocr`, {
      method: "POST",
      headers: as(alice),
    });
    expect(ocr.status).toBe(403);
    const ocrBody = (await expectMatchesContract(
      ocr,
      "POST",
      "/quote-photos/{id}/ocr",
    )) as { code: string; detail: string };
    expect(ocrBody.code).toBe("tier_limit_reached");
    expect(ocrBody.detail).toBe("ai_budget_reached");

    const reflections = await call(`/books/${bookId}/reflections`, {
      method: "POST",
      headers: as(alice),
      json: { stage: "end" },
    });
    expect(reflections.status).toBe(403);
    expect(await detailOf(reflections)).toBe("ai_budget_reached");

    const processed = await call(`/sessions/${sessionId}/process`, {
      method: "POST",
      headers: as(alice),
    });
    expect(processed.status).toBe(403);
    expect(await detailOf(processed)).toBe("ai_budget_reached");

    const bobOcr = await call(`/quote-photos/${crypto.randomUUID()}/ocr`, {
      method: "POST",
      headers: as(bob),
    });
    expect(bobOcr.status).toBe(404);
  });

  it("returns 401 without a token", async () => {
    const anonymous = await call(`/quote-photos/${crypto.randomUUID()}/ocr`, {
      method: "POST",
    });
    expect(anonymous.status).toBe(401);
  });
});
