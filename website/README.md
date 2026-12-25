# Netflix Enhanced Controls website

Install dependencies once with `npm ci` in the repository root. The site uses the same React, Vite, Tailwind and shadcn components as the extension. It gives them its own look through the theme tokens and `data-slot` rules in `src/styles.css`.

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm --prefix website run dev` | Start Vite with hot reload |
| `npm test -- website/src` | Check the static pages, keyboard demo and Worker headers |
| `npm --prefix website run build` | Type-check, prerender to `website/dist` and package the Worker and assets |
| `npm --prefix website run preview` | Preview the static pages locally |
| `npm --prefix website run deploy` | Build and publish both parts with the Cloudflare CLI (`cf` 1.x) |

The build prerenders the home page and all guides in `src/guide.ts`. The same page list powers navigation, canonical URLs and `sitemap.xml`. The separate 404 page uses `noindex` and stays out of the sitemap.

To add a guide, register it in `guides` with a unique trailing-slash path, title, description and shortcut examples. Keep existing section IDs stable for bookmarked links.

Vite copies the redirects from `public/`. The prerender step writes the static `_headers` file from the same policy used by the Worker.

Use `cf deploy --prebuilt --dry-run` from `website/` after building to validate the package in `.cloudflare/output/v1`. Deploying only `dist/` would omit the Worker. It adds a fresh CSP nonce to each HTML response so Cloudflare can apply it to injected verification scripts. HTML responses use `no-store`. Static assets keep their normal caching. The analytics beacon loads from Cloudflare Insights and reports to the same origin.

See [the media notes](ASSETS.md) for sources and licences.
