import { describe, expect, it } from "vitest";
import {
  isTokenUsable,
  minimumRemainingSeconds,
  tokenExpiry,
} from "./clerk-cache.ts";

const jwtExpiring = (exp: number) =>
  `h.${btoa(JSON.stringify({ exp })).replaceAll("+", "-").replaceAll("/", "_")}.s`;

describe("cached session token", () => {
  it("reads the expiry claim", () => {
    expect(tokenExpiry(jwtExpiring(1_000))).toBe(1_000);
  });

  it("is reused while enough lifetime remains", () => {
    const now = 1_000;
    expect(isTokenUsable(jwtExpiring(now + minimumRemainingSeconds), now)).toBe(
      true,
    );
  });

  it("is replaced when close to expiry", () => {
    const now = 1_000;
    expect(
      isTokenUsable(jwtExpiring(now + minimumRemainingSeconds - 1), now),
    ).toBe(false);
  });

  it("is replaced when it has no readable expiry", () => {
    expect(isTokenUsable("garbage", 1_000)).toBe(false);
  });
});
