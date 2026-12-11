// Delta-QA keeps a reference per branch: a commit a person poses in Delta-QA, never the SDK. This sends
// the `base` page of every pair of delta-qa.com/detects, all under one commit on the branch `bench`, then says which
// commit to pose. Run it once, pose the commit, then run the bench: each check is its own commit,
// compared to that reference.
// usage: node tools/delta-qa/references.mjs
import { chromium } from 'playwright';
import { open } from '@delta-qa/vision';
import { randomBytes } from 'node:crypto';
import { loadPages, VIEWPORT } from '../../pages.mjs';
import { API, BRANCH, APP, readCommit } from './adapter.mjs';

const pages = await loadPages();
const commit = randomBytes(20).toString('hex');
const browser = await chromium.launch({ channel: 'chrome' });
let sent = 0;
for (const page of pages) {
  const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  try {
    const tab = await context.newPage();
    const vision = await open(tab, { id: page.name, name: page.name, app: APP, commit, tag: null, branch: BRANCH, baseBranch: null });
    await tab.goto(page.base);
    await vision.check('page');
    sent++;
  } catch (e) {
    console.log(page.name, page.page, 'ERROR', String(e.message ?? e).split('\n')[0]);
  } finally {
    await context.close();
  }
}
await browser.close();
const detail = await readCommit(commit);
console.log(`\n${sent} references sent under commit ${commit} (${detail.status}), branch ${BRANCH}, server ${API}.`);
console.log(`Now pose it: in Delta-QA, open the CI page, choose the branch "${BRANCH}" and make this commit its reference.`);
