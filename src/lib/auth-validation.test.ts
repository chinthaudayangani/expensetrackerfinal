import { describe, expect, it } from "vitest";
import { isValidEmail, isValidPassword, isValidUsername, normalizeUsername, safeAuthDestination } from "./auth-validation";

describe("account validation", () => {
  it("normalizes a username and accepts 3–20 letters, numbers or underscores", () => {
    expect(normalizeUsername(" Chintha_1 ")).toBe("chintha_1");
    expect(isValidUsername("chintha_1")).toBe(true);
    expect(isValidUsername("ab")).toBe(false);
    expect(isValidUsername("has spaces")).toBe(false);
  });

  it("requires a valid-looking email address", () => {
    expect(isValidEmail("chintha@example.com")).toBe(true);
    expect(isValidEmail("chintha")).toBe(false);
  });

  it("requires passwords of at least 8 characters", () => {
    expect(isValidPassword("1234567")).toBe(false);
    expect(isValidPassword("12345678")).toBe(true);
  });

  it("only returns to a local tracker page after sign-in", () => {
    expect(safeAuthDestination("/history?filter=income")).toBe("/history?filter=income");
    expect(safeAuthDestination("https://example.com")).toBe("/");
    expect(safeAuthDestination("//example.com")).toBe("/");
    expect(safeAuthDestination("/auth")).toBe("/");
  });
});
