// Delta-QA Vision (@delta-qa/vision). Key: DELTAQA_API_KEY. Server: DELTAQA_SERVER_URL, else the SaaS.
// Delta-QA compares a check to the reference of its branch, a commit a person poses: run
// tools/delta-qa/references.mjs first and pose the commit it gives (see the README). Then every check
// is its own commit on the branch `bench`, as a CI would send it, and its verdict is read as soon as
// Delta-QA has decided it (GET /commits/{commit}).
import { open } from '@delta-qa/vision';
import { randomBytes } from 'node:crypto';

export const API = `${(process.env.DELTAQA_SERVER_URL ?? 'https://api.delta-qa.com').replace(/\/$/, '')}/api/vision/v1`;
export const BRANCH = 'bench';
export const APP = 'bench';
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function readCommit(commit) {
  for (const end = Date.now() + 600_000; Date.now() < end; await pause(250)) {
    const res = await fetch(`${API}/commits/${commit}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${process.env.DELTAQA_API_KEY}` },
    });
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Delta-QA answered ${res.status}`);
    const detail = await res.json();
    if (detail.status !== 'RUNNING') return detail;
  }
  throw new Error(`no verdict for commit ${commit} within 600 s`);
}

export default async function setup({ newTab }) {
  return async ({ name, url, phase }) => {
    // The reference was sent by references.mjs and posed in Delta-QA.
    if (phase === 'base') return { flagged: false, verdict: 'REFERENCE' };
    const { tab, close } = await newTab();
    try {
      const commit = randomBytes(20).toString('hex');
      const vision = await open(tab, { id: name, name, app: APP, commit, tag: null, branch: BRANCH, baseBranch: null });
      await tab.goto(url);
      await vision.check('page');
      const check = (await readCommit(commit)).checks[0];
      if (check.isNew) throw new Error('no reference for this test: run tools/delta-qa/references.mjs and pose its commit');
      if (check.result === 'FAILED') throw new Error('Delta-QA could not compare the page (FAILED)');
      return { flagged: check.result === 'UNRESOLVED', verdict: check.result, url: check.comparisonUrl };
    } finally {
      await close();
    }
  };
}
