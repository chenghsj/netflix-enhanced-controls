export default {
  worker: {
    name: 'shortcut-override-site',
    compatibilityDate: '2026-12-01',
    entrypoint: './src/worker.ts',
    domains: ['shortcut-override.chengbase.com'],
    workersDev: false,
    env: { ASSETS: { type: 'assets' } },
    assets: {
      notFoundHandling: '404-page',
      runWorkerFirst: ['/*', '!/assets/*', '!/robots.txt', '!/sitemap.xml'],
    },
  },
}
