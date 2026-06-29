import { describe, expect, it } from "vitest";
import { emailInDomain, normalizeEmail } from "./db";

describe("normalizeEmail", () => {
  it("lowercases and trims emails", () => {
    expect(normalizeEmail("  Pradeep@getstellar.ai  ")).toBe(
      "pradeep@getstellar.ai",
    );
  });
});

describe("emailInDomain", () => {
  it("matches users on the configured domain", () => {
    expect(emailInDomain("pradeep@getstellar.ai", "getstellar.ai")).toBe(true);
    expect(emailInDomain("Pradeep@getstellar.ai", "@getstellar.ai")).toBe(
      true,
    );
  });

  it("rejects users on other domains", () => {
    expect(emailInDomain("user@gmail.com", "getstellar.ai")).toBe(false);
    expect(emailInDomain("user@mail.getstellar.ai", "getstellar.ai")).toBe(
      false,
    );
  });
});