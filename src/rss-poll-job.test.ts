import { describe, expect, it } from "vitest";
import { clampRefreshMinutes, DEFAULT_RSS_REFRESH_MINUTES } from "./rss-poll-job";

describe("clampRefreshMinutes", () => {
  it("defaults below minimum to 5", () => {
    expect(clampRefreshMinutes(1)).toBe(5);
  });

  it("allows 15 minute default", () => {
    expect(clampRefreshMinutes(15)).toBe(15);
    expect(DEFAULT_RSS_REFRESH_MINUTES).toBe(15);
  });

  it("caps at 24 hours", () => {
    expect(clampRefreshMinutes(99999)).toBe(24 * 60);
  });
});
