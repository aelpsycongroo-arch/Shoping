import path from "node:path";
import { defineConfig } from "vitest/config";

const src = path.resolve(import.meta.dirname, "src");
const alias = {
  "@": src,
  // "server-only" throws outside a React Server build; tests run server code directly.
  "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts"),
};

export default defineConfig({
  test: {
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"] } },
      // Needs `npm run db:start`. Files share one database, so they run one after another.
      { resolve: { alias }, test: { name: "db", include: ["tests/db/**/*.test.ts"], fileParallelism: false, testTimeout: 20_000, hookTimeout: 30_000 } },
    ],
  },
});
