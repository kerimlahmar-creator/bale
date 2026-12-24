import { defineConfig } from "vitest/config";

// Some tests go through every country and year, which takes a busy computer more than the usual five seconds.
export default defineConfig({ test: { include: ["tests/**/*.test.ts"], testTimeout: 30_000 } });
