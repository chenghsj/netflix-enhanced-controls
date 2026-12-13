# Netflix Enhanced Controls website

Install dependencies once with `npm ci` in the repository root. The site uses the same React, Vite, Tailwind and shadcn components as the extension.

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm --prefix website run dev` | Start Vite with hot reload |
| `npm test -- website/src` | Check the static pages, keyboard demo and Worker headers |
| `npm --prefix website run build` | Type-check, prerender to `website/dist` and package the Worker and assets |
| `npm --prefix website run preview` | Preview the static pages locally |
| `npm --prefix website run deploy` | Build and publish both parts with the Cloudflare CLI (`cf` 1.x) |

The build prerenders the home page, shortcut guide and 404 page. Vite copies the redirects from `public/`. The prerender step writes the static `_headers` file from the same policy used by the Worker.

Use `cf deploy --prebuilt --dry-run` from `website/` after building to validate the package in `.cloudflare/output/v1`. Deploying only `dist/` would omit the Worker. It adds a fresh CSP nonce to each HTML response so Cloudflare can apply it to injected verification scripts. HTML responses use `no-store`. Static assets keep their normal caching. The analytics beacon loads from Cloudflare Insights and reports to the same origin.

See [the artwork notes](ASSETS.md) for the illustration prompts and media sources.
