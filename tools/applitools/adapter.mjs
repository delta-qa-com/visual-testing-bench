// Applitools Eyes (@applitools/eyes-playwright). Key: APPLITOOLS_API_KEY.
// Untested since the bench moved to the pages of delta-qa.com/detects: we have no Applitools account.
// mode: 'classic', the default (the page is taken here and only its image is sent: sendDom false), or 'ufg' (Ultrafast Grid, rendered by
// Applitools in Chrome at the same size). Match level: Strict, the default.
export default async function setup({ mode, viewport, newTab }) {
  const { Eyes, ClassicRunner, VisualGridRunner, Target, Configuration, BatchInfo, MatchLevel, BrowserType } =
    await import('@applitools/eyes-playwright');
  const ufg = mode === 'ufg';
  const runner = ufg ? new VisualGridRunner({ testConcurrency: 1 }) : new ClassicRunner();
  const batch = new BatchInfo({ name: `bench-${ufg ? 'ufg' : 'classic'}` });
  return async ({ name, url }) => {
    const { tab, close } = await newTab();
    try {
      const config = new Configuration();
      config.setApiKey(process.env.APPLITOOLS_API_KEY); config.setBatch(batch);
      config.setAppName('bench'); config.setTestName(name);
      config.setViewportSize(viewport); config.setMatchLevel(MatchLevel.Strict);
      if (ufg) config.addBrowser(viewport.width, viewport.height, BrowserType.CHROME);
      else config.setSendDom(false);
      const eyes = new Eyes(runner); eyes.setConfiguration(config);
      await eyes.open(tab);
      await tab.goto(url);
      await eyes.check('page', Target.window().fully());
      const r = await eyes.close(false);
      const verdict = r.getIsNew() ? 'NEW' : String(r.getStatus()).toUpperCase();
      return { flagged: verdict === 'UNRESOLVED', verdict, url: r.getUrl() };
    } finally {
      await close();
    }
  };
}
