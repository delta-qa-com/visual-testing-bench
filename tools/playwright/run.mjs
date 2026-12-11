// Runs the bench with Playwright's toHaveScreenshot: the reference once, then <passes> times the base
// page again and the current page, each a run of the Playwright test runner; then writes the same
// results file as bench.mjs.
// usage: node tools/playwright/run.mjs <passes> <results.json>
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPages } from '../../pages.mjs';

const [passes, out] = process.argv.slice(2);
if (!out) {
  console.error('usage: node tools/playwright/run.mjs <passes> <results.json>');
  process.exit(2);
}
const here = fileURLToPath(new URL('.', import.meta.url));
const work = mkdtempSync(join(tmpdir(), 'bench-playwright-'));
const raw = join(work, 'raw.jsonl');
// The list is read once and handed to every run: the catalogue cannot change between two passes.
const pairs = await loadPages();
const list = join(work, 'pairs.json');
writeFileSync(list, JSON.stringify(pairs));
const run = (phase) => spawnSync('npx', ['playwright', 'test', '-c', join(here, 'playwright.config.mjs'),
  ...(phase === 'base' ? ['--update-snapshots=all'] : [])], {
  stdio: 'inherit',
  env: { ...process.env, BENCH_PAGES: list, BENCH_PHASE: phase, BENCH_RAW: raw, BENCH_WORK: work },
});

run('base');
for (let i = 0; i < Number(passes); i++) { run('same'); run('changed'); }

const lines = readFileSync(raw, 'utf8').trim().split('\n').map(l => JSON.parse(l));
// No reference could be kept: every comparison of the pair fails, as it would in a CI.
const unstable = (base, checks) => (base.unstable ? checks.map(({ error, ...c }) => ({ ...c, flagged: true, verdict: 'UNSTABLE' })) : checks);
const rows = pairs.map(pair => {
  const mine = lines.filter(l => l.name === pair.name);
  const base = mine.find(l => l.phase === 'base') ?? { error: 'not run' };
  const same = base.error ? [] : unstable(base, mine.filter(l => l.phase === 'same'));
  const changed = base.error ? [] : unstable(base, mine.filter(l => l.phase === 'changed'));
  const error = base.error ?? [...same, ...changed].find(c => c.error)?.error;
  return { name: pair.name, page: pair.page, expected: pair.expected, base, same, changed, error };
});
writeFileSync(out, JSON.stringify(rows, null, 1));
rmSync(work, { recursive: true, force: true });
console.log(`written ${out}`);
