// The test pages: the before/after pairs of delta-qa.com/detects, read online at every run, so the bench
// always plays the catalogue that page shows.
export const DETECTS = 'https://delta-qa.com/assets/detects.en.json';

export async function loadPages() {
  const res = await fetch(DETECTS);
  if (!res.ok) throw new Error(`${DETECTS} answered ${res.status}`);
  const catalogue = await res.json();
  console.error(`delta-qa.com/detects: ${catalogue.cases.length} pairs, catalogue of ${catalogue.generatedAt}`);
  // The site serves each page without its .html (with .html, it redirects).
  const url = (path) => new URL(path.replace(/\.html$/, ''), 'https://delta-qa.com').href;
  return catalogue.cases.map((c) => ({
    name: `${c.category}-${c.id}`,
    page: `${c.category}/${c.id}`,
    base: url(c.baseline),
    current: url(c.current),
    // The number of changes a person sees; 0: nothing should be flagged.
    expected: c.logicalChanges ?? 0,
  }));
}

// The size the catalogue of delta-qa.com/detects is measured at: some pairs change only above a width.
export const VIEWPORT = { width: 1920, height: 1080 };
