import { defineConfig } from "vitest/config";

const exclude = ["node_modules/**", "docs/**", "e2e/**", ".next/**", "out/**", ".cache/**"];
const testTimeout = 30_000;

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["**/*.test.ts"],
          exclude,
          testTimeout,
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["**/*.test.tsx"],
          exclude,
          testTimeout,
        },
      },
    ],
  },
});
