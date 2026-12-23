import { defineConfig } from "@playwright/test";

/** Give another port to run the tests a second time beside another run. It then builds into a folder of its own. */
const PORT = Number(process.env.E2E_PORT ?? 5187);
const FOLDER = PORT === 5187 ? "dist" : `node_modules/.cache/site-${PORT}`;
/** Vite lets one build run at a time. With a folder of its own, a second one can do no harm. */
const BESIDE = PORT === 5187 ? "" : "--bypass-lock ";
// Draws WebGL without a graphics chip, so the tests see the same globe on every machine.
const args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
/** The Chrome that is installed, so that nothing has to be downloaded. */
const chrome = { channel: "chrome", launchOptions: { args } };

export default defineConfig({
  testDir: "tests/e2e",
  // Each run empties this folder first, so a second one needs its own.
  outputDir: PORT === 5187 ? "test-results" : `node_modules/.cache/results-${PORT}`,
  timeout: 45_000,
  expect: { timeout: 15_000 },
  // Drawing in software is heavy work, and tests that wait for each other fail for no reason.
  workers: process.env.CI ? 1 : 2,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: `http://127.0.0.1:${PORT}/bale/`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...chrome, viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { ...chrome, viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
  // The built site, served from a subfolder, because that is what people will open.
  webServer: { command: `npx vite build ${BESIDE}--outDir ${FOLDER} --emptyOutDir && node tests/e2e/serve.ts ${PORT} ${FOLDER}`, url: `http://127.0.0.1:${PORT}/bale/`, timeout: 60_000 },
});
