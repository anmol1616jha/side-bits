import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // The in-memory MongoDB can take a while to start the first time (it downloads a binary).
    hookTimeout: 120_000,
    testTimeout: 20_000,
    fileParallelism: false,
  },
});
