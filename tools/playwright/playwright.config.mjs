// Playwright's own screenshot comparison (expect(page).toHaveScreenshot), with its default settings.
import { defineConfig } from '@playwright/test';
import { VIEWPORT } from '../../pages.mjs';

export default defineConfig({
  testDir: '.',
  testMatch: 'bench.spec.mjs',
  workers: 1,
  timeout: 60_000,
  reporter: 'dot',
  outputDir: `${process.env.BENCH_WORK}/output`,
  snapshotPathTemplate: `${process.env.BENCH_WORK}/snapshots/{arg}{ext}`,
  use: { channel: 'chrome', viewport: VIEWPORT, deviceScaleFactor: 1 },
});
