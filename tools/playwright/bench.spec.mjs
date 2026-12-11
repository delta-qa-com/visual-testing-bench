// One test per pair. BENCH_PHASE=base writes the reference from the base page (run with
// --update-snapshots=all); same compares the base page loaded again, changed the current page. Each
// verdict is appended to BENCH_RAW, one JSON line.
import { test, expect } from '@playwright/test';
import { readFileSync, appendFileSync } from 'node:fs';

const pairs = JSON.parse(readFileSync(process.env.BENCH_PAGES, 'utf8'));
const phase = process.env.BENCH_PHASE;

for (const pair of pairs) {
  test(pair.name, async ({ page: tab }) => {
    const start = performance.now();
    const row = { name: pair.name, phase };
    try {
      await tab.goto(phase === 'changed' ? pair.current : pair.base);
      try {
        await expect(tab).toHaveScreenshot(`${pair.name}.png`, { fullPage: true });
        row.flagged = false;
      } catch (e) {
        if (!/toHaveScreenshot/.test(String(e.message))) throw e;
        // The base: the page never gave two identical screenshots in a row, so no reference can be kept
        // and the test fails, as it would in a CI.
        row.flagged = true;
        if (phase === 'base') row.unstable = true;
      }
      row.verdict = row.unstable ? 'UNSTABLE' : row.flagged ? 'FAIL' : 'PASS';
      row.ms = Math.round(performance.now() - start);
    } catch (e) {
      row.error = String(e.message ?? e).split('\n')[0].slice(0, 200);
    }
    appendFileSync(process.env.BENCH_RAW, JSON.stringify(row) + '\n');
  });
}
