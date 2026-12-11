// Counts a results file the way delta-qa.com/detects does: false positives, false negatives, time.
// usage: node score.mjs <results.json> [<results.json>…]
import { readFileSync } from 'node:fs';

const median = (xs) => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const list = (rows) => (rows.length ? `\n    ${rows.map(r => r.page).join(', ')}` : '');

for (const file of process.argv.slice(2)) {
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  const played = rows.filter(r => !r.error);
  // The reference loaded again and flagged: a false positive (the stability test of /detects).
  const unstable = played.filter(r => r.same.some(c => c.flagged));
  // A pair without a change a person sees, flagged: a false positive.
  const noChange = played.filter(r => r.expected === 0);
  const flaggedNoChange = noChange.filter(r => r.changed.some(c => c.flagged));
  // A pair with a change, missed at least once: a false negative.
  const withChange = played.filter(r => r.expected > 0);
  const missed = withChange.filter(r => r.changed.some(c => !c.flagged));
  const ms = played.flatMap(r => [...r.same, ...r.changed].map(c => c.ms)).filter(Number.isFinite);
  console.log(`\n${file}`);
  console.log(`  pairs played: ${played.length} of ${rows.length} (errors: ${rows.length - played.length})`);
  console.log(`  false positives, the reference loaded again and flagged: ${unstable.length} of ${played.length}${list(unstable)}`);
  console.log(`  false positives, pairs without a visible change flagged: ${flaggedNoChange.length} of ${noChange.length}${list(flaggedNoChange)}`);
  console.log(`  false negatives, pairs with a change missed: ${missed.length} of ${withChange.length}${list(missed)}`);
  console.log(`  median time of a check: ${median(ms) ?? '-'} ms`);
  for (const r of rows.filter(r => r.error)) console.log(`  error: ${r.page}: ${r.error}`);
}
