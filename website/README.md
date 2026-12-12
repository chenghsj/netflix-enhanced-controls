# Netflix Enhanced Controls website

Install dependencies once with `npm ci` in the repository root. The site uses the same React, Vite, Tailwind and shadcn components as the extension.

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm --prefix website run dev` | Start Vite with hot reload |
| `npm test -- website/src/site.test.tsx` | Check the static pages and keyboard demo |
| `npm --prefix website run build` | Type-check and build the static site in `website/dist` |
| `npm --prefix website run preview` | Preview the production build |

The build prerenders the home page, the shortcut guide and a 404 page. Vite copies the Cloudflare headers and redirects from `public/`. The deploy script continues to use the cf CLI and the domain in `cloudflare.config.ts`.

See [the artwork notes](ASSETS.md) for the illustration prompts and media sources.
