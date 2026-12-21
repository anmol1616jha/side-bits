import { describe, expect, it } from "vitest";
import metadata from "../../project.config";

describe("secret-santa project config", () => {
  it("is honest that this project needs an account and stores data", () => {
    expect(metadata.slug).toBe("secret-santa");
    expect(metadata.dataHandling).toMatch(/account/);
  });
});
