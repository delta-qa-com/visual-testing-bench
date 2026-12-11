// The bench: the test pages of delta-qa.com/detects, the same protocol, one tool at a time.
// For each pair: its `base` page becomes the reference; then, <passes> times, the base page is loaded again
// (`same`: nothing must be flagged) and the `current` page is loaded (`changed`: it must be flagged when
// the pair has a change a person sees, `expected` > 0, and must not be when it has none).
// The tool is tools/<tool>/adapter.mjs; its keys are read in the environment, never in the code.
// usage: node bench.mjs <tool> <passes> <results.json> [mode]
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { loadPages, VIEWPORT } from './pages.mjs';

const [tool, passes, out, mode] = process.argv.slice(2);
if (!out) {
  console.error('usage: node bench.mjs <tool> <passes> <results.json> [mode]');
  process.exit(2);
}

const browser = await chromium.launch({ channel: 'chrome' });
const { default: setup } = await import(`./tools/${tool}/adapter.mjs`);
// An adapter returns take({ name, url, phase }) → { flagged, verdict, url? }; it opens its own tab with
// newTab(), or drives its own browser. `phase` is 'base' (the reference) or 'check'.
const take = await setup({ mode, viewport: VIEWPORT, newTab: async () => {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const tab = await context.newPage();
  return { tab, close: () => context.close() };
} });

// A bench that stopped goes on where it was: the pairs measured without an error are kept.
const rows = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')).filter(r => !r.error) : [];
const done = new Set(rows.map(r => r.name));

async function shoot(name, url, phase) {
  const start = performance.now();
  try {
    const r = await take({ name: mode ? `${mode}-${name}` : name, url, phase });
    return { ...r, ms: Math.round(performance.now() - start) };
  } catch (e) {
    const text = e instanceof Error ? e.message : typeof e === 'object' ? JSON.stringify(e) : String(e);
    return { error: String(text).split('\n')[0].slice(0, 200) };
  }
}

for (const pair of (await loadPages()).filter(p => !done.has(p.name))) {
  const base = await shoot(pair.name, pair.base, 'base');
  const same = [];
  const changed = [];
  if (!base.error) {
    for (let i = 0; i < Number(passes); i++) {
      same.push(await shoot(pair.name, pair.base, 'check'));
      changed.push(await shoot(pair.name, pair.current, 'check'));
    }
  }
  const error = base.error ?? [...same, ...changed].find(c => c.error)?.error;
  rows.push({ name: pair.name, page: pair.page, expected: pair.expected, base, same, changed, error });
  const n = (xs) => `${xs.filter(c => c.flagged).length}/${xs.length}`;
  console.log(pair.page, error ? 'ERROR ' + error : `expected=${pair.expected} same flagged=${n(same)} changed flagged=${n(changed)}`);
  writeFileSync(out, JSON.stringify(rows, null, 1));
}
await browser.close();
