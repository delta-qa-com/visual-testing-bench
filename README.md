# Visual testing bench

The test pages of [delta-qa.com/detects](https://delta-qa.com/en/detects/), the same protocol, one visual
testing tool at a time. Run it with the tools you are choosing between, and judge on your own results.

The pages are the before/after pairs of the catalogue that page shows (458 on 5 December 2026: colours,
text, layout, borders, visibility, forms, animations, images, responsive layouts, CSS, real interface
pages…), read online at every run. The bench measures, like delta-qa.com/detects:

- **false positives**:
  - every "before" page is loaded again: nothing must be flagged;
  - 14 pairs change nothing a person can see, and must not be flagged: 7 change only the markup (a class
    renamed, a wrapper added, `inert` attributes, elements reordered, whitespace, a shadow DOM rebuilt),
    5 are live animations, 2 shift a colour below what the eye tells apart. Read them and judge whether
    they matter for you;
- **false negatives**: the 444 other pairs have a change a person sees, which must be flagged;
- **the time of a check**, from the start of the test to the tool's verdict.

## The tools

| Tool | Folder | What it needs |
|---|---|---|
| Delta-QA Vision | [`tools/delta-qa`](tools/delta-qa/) | `npm install @delta-qa/vision`, a key in `DELTAQA_API_KEY` (free account: *Settings → Workspace → API keys*, a role that can edit); `DELTAQA_SERVER_URL` for an on-premise server; one reference to pose, see below |
| Applitools Eyes | [`tools/applitools`](tools/applitools/adapter.mjs) | `npm install @applitools/eyes-playwright`, a key in `APPLITOOLS_API_KEY` (a trial account is enough); mode `classic` (the default: only the image is sent, `sendDom` off) or `ufg` (Ultrafast Grid) |
| Playwright `toHaveScreenshot` | [`tools/playwright`](tools/playwright/) | nothing more: open source, runs on your machine |
| BackstopJS | [`tools/backstopjs`](tools/backstopjs/adapter.mjs) | `npm install backstopjs`: open source, runs on your machine |

Each tool runs with its default comparison settings: no ignored region, no tolerance added, no wait
added.

**Another tool**: write `tools/<tool>/adapter.mjs`. Its default export receives `{ mode, viewport, newTab }`
(`newTab()` opens a Playwright tab at the size of the bench and returns `{ tab, close }`) and returns
`take({ name, url, phase })`: load `url`, have the tool check the whole page under the test `name`, and
return `{ flagged, verdict, url }` (`url`, the link to the result, is optional). `phase` is `base` for the
reference, `check` for a comparison. The adapters of the commercial tools are about thirty lines each.

## Requirements

- Node.js 22 or later.
- Google Chrome installed: the bench launches the Chrome of the machine (`channel: 'chrome'`).
- An internet connection: the pages are read on delta-qa.com.

## Run it

```bash
npm install
npm install @delta-qa/vision @applitools/eyes-playwright backstopjs   # the tools you compare
```

Keys are read in the environment, never in the code:

```bash
export DELTAQA_API_KEY=…
export APPLITOOLS_API_KEY=…
```

The arguments: the tool, the number of passes, the results file, and for Applitools the mode.

```bash
node bench.mjs delta-qa   2 results-delta-qa.json
node bench.mjs applitools 2 results-applitools.json classic
node bench.mjs backstopjs 2 results-backstopjs.json
node tools/playwright/run.mjs 2 results-playwright.json

node score.mjs results-*.json
```

**Delta-QA: pose the reference first.** Delta-QA compares a check with the reference of its branch, a
commit that a person poses; the SDK never poses one. Before the bench, send every "before" page in one
commit:

```bash
node tools/delta-qa/references.mjs
```

It prints the commit. In Delta-QA, open the CI page, choose the branch `bench` and make that commit its
reference. Then run the bench.

Do not run two benches at the same time: they would share the machine and skew the times. A bench run by
`bench.mjs` that stopped goes on where it was: the pairs already measured without an error are kept.
`tools/playwright/run.mjs` always starts over.

## The protocol

For each pair, in a new browser context, a window of 1920 × 1080 (the size delta-qa.com/detects is
measured at: some pairs change only above a width), density 1:

1. the "before" page is loaded (Playwright waits for the `load` event), the whole page is taken, and it
   becomes the reference;
2. then, for each pass, the "before" page is loaded again and checked, and the "after" page is loaded and
   checked.

A page is **flagged** when the tool asks for a judgment (Delta-QA and Applitools: `UNRESOLVED`;
Playwright and BackstopJS: a failed comparison). `toHaveScreenshot` waits for two identical screenshots
in a row: on a page that never gives them, no reference can be kept and the test fails at every run, as
it would in a CI; the bench counts it as flagged (`UNSTABLE`). A page flagged at least once where nothing
should be is a false positive; a change missed at least once is a false negative. A technical failure is
counted apart, as an error.

## Our results

Run on 11 December 2026, catalogue of delta-qa.com/detects of 5 December 2026 (458 pairs),
2 passes, Delta-QA 3.3.5.

- The bench, its browser (Chrome on macOS), Playwright and BackstopJS ran on an Apple M3 Pro laptop
  (12 cores, 36 GB of RAM).
- Delta-QA compared on one VPS: 4 vCPU, 8 GB of RAM. Its time includes sending the page from
  the laptop and waiting for the verdict.

| | Delta-QA Vision | Playwright `toHaveScreenshot` | BackstopJS |
|---|---|---|---|
| "Before" page loaded again, flagged | 0 of 458 | 1 of 458 | 7 of 458 |
| Pairs without a visible change, flagged | 0 of 14 | 1 of 14 | 2 of 14 |
| Pairs with a change, missed | 0 of 444 | 87 of 444 | 85 of 444 |
| Errors | 0 | 0 | 0 |
| Median time of a check | 1.57 s | 0.51 s | 0.90 s |

- Times are not comparable as they stand: Delta-QA compares on the VPS above, across the network; the two
  others compare on the laptop. BackstopJS also launches its own browser at every check.
- Applitools Eyes: its terms of use forbid publishing the results of a test or a comparison of the
  service without Applitools' written consent. Run it yourself with your own account.
- `score.mjs` lists every page behind each number.

These are our results, on our machine, on pages we wrote: run the bench to get yours.

## Reading the results

Each line of a results file gives the pair, the number of changes a person sees (`expected`), and for
the reference (`base`), each reload of the "before" page (`same`) and each check of the "after" page
(`changed`): the verdict, the time, and the link to the result in the tool when it has one. `score.mjs`
counts them.

## The limits of this bench

- The pages were written by the Delta-QA team, to put Delta-QA to the test, and the catalogue is the one
  Delta-QA is tuned on: each page holds one phenomenon; they are not real sites.
- Times depend on the network between your machine, delta-qa.com and each service.
- Few passes: a false positive that shows up once in ten loads may go unseen. Raise the number of passes.
- The catalogue changes when it grows: the bench prints the date of the catalogue it played.
- Delta-QA is measured through Delta-QA Vision, not through its scenarios recorded without code.

## Licence

Apache License 2.0. Each tool keeps its own licence and terms of use.
