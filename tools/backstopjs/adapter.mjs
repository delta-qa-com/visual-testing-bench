// BackstopJS, open source, run on this machine with its default settings (misMatchThreshold 0.1) and its
// Playwright engine in the installed Chrome. BackstopJS opens its own browser at every run: its time
// counts that launch, which the other tools do not pay.
import backstop from 'backstopjs';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default async function setup({ viewport }) {
  const dir = mkdtempSync(join(tmpdir(), 'bench-backstop-'));
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  const config = (name, url) => ({
    id: 'bench',
    viewports: [{ label: 'desktop', ...viewport }],
    scenarios: [{ label: name, url }],
    engine: 'playwright',
    engineOptions: { browser: 'chromium', channel: 'chrome' },
    paths: {
      bitmaps_reference: join(dir, 'reference'), bitmaps_test: join(dir, 'test'),
      engine_scripts: join(dir, 'engine'), html_report: join(dir, 'html'), json_report: join(dir, 'json'),
    },
    report: ['json'],
    asyncCaptureLimit: 1,
  });
  return async ({ name, url, phase }) => {
    if (phase === 'base') {
      await backstop('reference', { config: config(name, url) });
      return { flagged: false, verdict: 'REFERENCE' };
    }
    await backstop('test', { config: config(name, url) }).catch(() => {}); // rejects when a test fails
    const report = JSON.parse(readFileSync(join(dir, 'json', 'jsonReport.json'), 'utf8'));
    const test = report.tests.find(t => t.pair.label === name);
    if (!test) throw new Error('BackstopJS wrote no result');
    if (test.pair.engineErrorMsg || test.pair.error) throw new Error(String(test.pair.engineErrorMsg ?? test.pair.error));
    return { flagged: test.status === 'fail', verdict: test.status.toUpperCase() };
  };
}
