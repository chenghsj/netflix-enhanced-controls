import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

// Use the same alias resolution and JSX transforms as the client, without a listening port.
const server = await createServer({
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { render, origin, pages } = await server.ssrLoadModule('/src/render.tsx')
  const { securityHeaders } = await server.ssrLoadModule('/src/worker.ts')
  const headers = Object.entries(securityHeaders()).map(([key, value]) => `  ${key}: ${value}`)
  await writeFile('dist/_headers', `/*\n${headers.join('\n')}\n`)
  const html = await readFile('dist/index.html', 'utf8')
  const paths = Object.values(pages).map((page) => page.path)
  for (const path of [...paths, '/404.html']) {
    if (path.endsWith('/')) await mkdir('dist' + path, { recursive: true })
    const { head, app } = render(path)
    const name = path.endsWith('/') ? path + 'index.html' : path
    await writeFile(
      'dist' + name,
      html.replace('<!--head-->', () => head).replace('<!--app-->', () => app),
    )
  }
  await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`)
  await writeFile(
    'dist/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((path) => `  <url><loc>${origin}${path}</loc></url>`).join('\n')}
</urlset>
`,
  )
} finally {
  await server.close()
}
