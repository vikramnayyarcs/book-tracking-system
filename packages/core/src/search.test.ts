import { describe, expect, it } from "vitest";
import { hasCjk, parseSearch, substringSnippet } from "./search.ts";

describe("parseSearch", () => {
  it("trims the query and defaults the limit", () => {
    expect(parseSearch("  habits ", undefined)).toEqual({
      ok: true,
      query: "habits",
      limit: 20,
    });
  });

  it("rejects an empty or long query and a bad limit", () => {
    expect(parseSearch(undefined, undefined).ok).toBe(false);
    expect(parseSearch("   ", undefined).ok).toBe(false);
    expect(parseSearch("a".repeat(201), undefined).ok).toBe(false);
    expect(parseSearch("a", "0").ok).toBe(false);
    expect(parseSearch("a", "51").ok).toBe(false);
    expect(parseSearch("a", "x").ok).toBe(false);
    expect(parseSearch("a", "50")).toMatchObject({ ok: true, limit: 50 });
  });
});

describe("CJK search", () => {
  it("detects Japanese and Chinese text", () => {
    expect(hasCjk("時間")).toBe(true);
    expect(hasCjk("かん")).toBe(true);
    expect(hasCjk("habits")).toBe(false);
    expect(hasCjk("الوقت")).toBe(false);
  });

  it("marks a word inside an unbroken run", () => {
    expect(substringSnippet("時間の感覚が変わる。", "時間")).toBe(
      "[時間]の感覚が変わる。",
    );
    expect(substringSnippet("時間の感覚が変わる。", "感覚")).toBe(
      "時間の[感覚]が変わる。",
    );
  });
});
