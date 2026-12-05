import { mkdir, cp, copyFile, writeFile, readFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

import { guide, guidePath, guideBody } from './shortcut-guide.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const dist = resolve(root, 'dist')
const origin = 'https://shortcut-override.chengbase.com'
const filmId = 'tpnYxf8SP7E'
const filmUrl = `https://www.youtube.com/watch?v=${filmId}`
const filmEmbedUrl = `https://www.youtube-nocookie.com/embed/${filmId}?autoplay=1&amp;playsinline=1&amp;enablejsapi=1&amp;origin=${encodeURIComponent(origin)}`
const repo = 'https://github.com/chenghsj/netflix-shortcut-override'
const stores = {
  Chrome:
    'https://chromewebstore.google.com/detail/shortcut-override-for-net/jebnhiecgnchnioahfagmnebdknddbom',
  Edge: 'https://microsoftedge.microsoft.com/addons/detail/shortcut-override-for-net/ddfnieehcebicbmnejlafjphppdjmdhi',
  Firefox: 'https://addons.mozilla.org/firefox/addon/70ea1dc7212746bd96bd/',
}
const copy = {
  nav: 'Main navigation',
  skip: 'Skip to content',
  title: 'Custom Netflix Keyboard Shortcuts | Shortcut Override for Netflix',
  desc: 'Customize Netflix keyboard shortcuts, hold a key for 2× speed, jump between subtitles and keep captions in Picture-in-Picture. Available for Chrome, Edge and Firefox.',
  heading: ['Your keys.', 'Your pace.'],
  lead: 'Customize your Netflix keyboard shortcuts. Replay a line of dialogue, rewind a few seconds, or hold a key to speed through a scene.',
  install: 'Get the extension',
  add: 'Add to',
  otherStores: 'Also on',
  conjunction: 'and',
  try: 'Try the keys',
  guide: 'Shortcut guide',
  demo: 'Try the demo',
  film: 'Watch the film',
  filmTitle: 'Shortcut Override for Netflix · Product film',
  close: 'Close film',
  art: 'A yellow K key on a cream mechanical keypad with an orange spacebar.',
  tryTitle: 'Give the keys a spin.',
  tryDesc:
    'This player uses K as a custom playback key. Try the buttons, or focus the clip and use your keyboard.',
  movie:
    'Interactive sample from Sintel. Press K to play or pause, hold K for double speed, and press Left Arrow to rewind.',
  actionTap: 'Play / pause',
  tapDesc: 'Tap once to toggle playback.',
  actionHold: 'Hold for 2×',
  holdDesc: 'Release to return to your previous speed.',
  actionBack: 'Rewind 10 seconds',
  backDesc: 'Jump back to catch what you missed.',
  press: 'Play sample',
  paused: 'Paused',
  playing: 'Playing',
  doubled: 'Playing at 2×',
  rewound: 'Rewound',
  failed: 'Playback unavailable. Try the product film.',
  sample: 'Sintel sample',
  credit: 'Film excerpt and stills from',
  excerpt: 'by Blender Foundation. Cropped and retimed under',
  guideTitle: 'Netflix shortcut guide.',
  guideDesc: 'Start with these default keys. Change their bindings in the extension’s settings.',
  groups: [
    [
      'Playback',
      'Tap Space to play or pause. Hold the same key for temporary speed.',
      [
        ['Play / pause', 'Space'],
        ['Forward / rewind 10 seconds', '→ / ←'],
        ['Skip a visible intro', 'S'],
      ],
    ],
    [
      'Subtitles',
      'Enable sentence navigation in settings to jump between lines. You can also switch between your favorite tracks.',
      [
        ['Previous / next line', 'A / D'],
        ['Show or hide subtitles', 'C'],
        ['Cycle subtitle size', 'Shift + C'],
      ],
    ],
    [
      'Picture-in-Picture',
      'On Chrome or Edge 116 or later, keep the movie and its subtitles visible above other windows.',
      [
        ['Open or close Picture-in-Picture', 'P'],
        ['Mute', 'M'],
      ],
    ],
  ],
  settingsAlt: 'Extension settings showing the Playback shortcut editor and hold-speed controls.',
  settingsCaption: 'Playback settings inside the extension',
  installTitle: 'Pick your browser.',
  installCopy: 'Install the extension, open a Netflix video, then choose your keys in Settings.',
  storeAction: 'Install on',
  privacy: 'Privacy',
  help: 'User guide',
  helpPath: '/blob/master/README.md',
  disclaimer: 'Independent extension. Unaffiliated with Netflix.',
  error: 'Page not found',
  home: 'Back to the homepage',
  keyboardHold: 'Press and hold. Keyboard users can hold K in the player.',
}
const icon = (type) => '<span aria-hidden="true" class="symbol ' + type + '"></span>'
const storeIcon = (name) => '<img src="/assets/' + name.toLowerCase() + '.svg" width="20" height="20" alt="">'
const siteName = 'Shortcut Override for Netflix'
const shareImage = origin + '/assets/share.jpg'

function shell(t, suffix = '') {
  const url = origin + '/' + suffix
  const title = suffix ? guide.title : t.title
  const description = suffix ? guide.description : t.desc
  const websiteId = origin + '/#website'
  const appId = origin + '/#extension'
  const graph = [
    { '@type': 'WebSite', '@id': websiteId, name: siteName, url: origin + '/', inLanguage: 'en' },
    { '@type': 'WebPage', '@id': url + '#page', url, name: title, description, inLanguage: 'en',
      isPartOf: { '@id': websiteId }, ...(suffix ? { about: { '@id': appId }, breadcrumb: { '@id': url + '#breadcrumb' } }
        : { mainEntity: { '@id': appId } }) },
  ]
  if (suffix) {
    graph.push({ '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
      { '@type': 'ListItem', position: 1, name: guide.home, item: origin + '/' },
      { '@type': 'ListItem', position: 2, name: guide.label, item: url },
    ] })
  } else {
    graph.push({ '@type': 'SoftwareApplication', '@id': appId, name: siteName, url: origin + '/',
      description: t.desc, applicationCategory: 'BrowserApplication', applicationSubCategory: 'Browser extension',
      installUrl: Object.values(stores), image: origin + '/assets/mark.png', screenshot: origin + '/assets/settings.webp',
      sameAs: [repo, ...Object.values(stores)] })
  }
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f8f5ea">
<title>${title}</title><meta name="description" content="${description}"><meta name="robots" content="max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${siteName}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${url}">
<meta property="og:locale" content="en_US">
<meta property="og:image" content="${shareImage}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${t.art}">
<meta name="twitter:card" content="summary_large_image"><link rel="icon" href="/assets/mark.png"><link rel="preload" href="/assets/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css"><script type="application/ld+json">${json}</script>${suffix ? '' : '<script type="module" src="/site.js"></script>'}</head>
<body><a href="#main" class="skip">${t.skip}</a><header class="site-head"><div class="wrap head-inner"><a class="brand" href="/"><img src="/assets/mark.png" width="44" height="44" alt=""><span>Shortcut Override<small>for Netflix</small></span></a><nav aria-label="${t.nav}"><a href="/#demo" class="nav-link">${t.try}</a><a href="/${guidePath}" class="nav-link">${t.guide}</a><a href="/#install" class="nav-install">${t.install}</a></nav></div></header>`
}
function footer(t) {
  return `<footer class="wrap"><div class="foot-top"><span class="foot-brand"><img src="/assets/mark.png" width="26" height="26" alt=""> Shortcut Override for Netflix</span><nav aria-label="${t.help}"><a href="${repo + t.helpPath}">${t.help}</a><a href="${repo}/blob/master/PRIVACY.md">${t.privacy}</a><a href="${repo}">GitHub</a></nav></div><p>${t.disclaimer} ${t.credit} <a href="https://durian.blender.org/">Sintel</a> ${t.excerpt} <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>.</p></footer>`
}
function page(t) {
  const rows = t.groups
    .map(
      ([name, intro, items], i) =>
        `<details ${i === 0 ? 'open' : ''}><summary>${name}<span aria-hidden="true" class="expand"></span></summary><div class="details-body"><p>${intro}</p><dl>${items.map(([label, key]) => `<div><dt>${label}</dt><dd><kbd>${key}</kbd></dd></div>`).join('')}</dl></div></details>`,
    )
    .join('')
  return shell(t) + `
<main id="main"><section class="hero wrap"><div class="pitch"><h1>${t.heading[0]}<br>${t.heading[1]}</h1><p>${t.lead}</p><div class="hero-actions"><a class="button primary" data-install href="${stores.Chrome}">${storeIcon('Chrome')}<span>${t.add} Chrome</span></a><a class="try-link" href="#demo">${t.demo} <span aria-hidden="true">↓</span></a></div><p class="others"><span>${t.otherStores}</span> <a href="${stores.Edge}">Edge</a> ${t.conjunction} <a href="${stores.Firefox}">Firefox</a></p></div>
<a class="art" data-film href="${filmUrl}" aria-haspopup="dialog" aria-label="${t.film} (0:48)"><picture><source media="(max-width:640px)" srcset="/assets/keys-small.webp"><img src="/assets/keys.webp" width="1200" height="960" fetchpriority="high" alt="${t.art}"></picture><span class="watch">${icon('play-icon')} ${t.film} <time>0:48</time></span></a></section>
<section class="demo-section" id="demo"><div class="wrap"><div class="section-heading"><h2>${t.tryTitle}</h2><p>${t.tryDesc}</p></div><div class="demo-layout" data-demo data-paused="${t.paused}" data-playing="${t.playing}" data-doubled="${t.doubled}" data-rewound="${t.rewound}" data-failed="${t.failed}">
<div class="screen"><button type="button" class="viewport" aria-label="${t.movie}"><video muted playsinline preload="none" poster="/assets/sintel-poster.webp" src="/assets/sintel-demo.mp4"></video><span class="center-play">${icon('play-icon')}</span></button><div class="screen-bar"><span>${t.sample}</span><span class="status" aria-live="polite">${t.paused}</span><time data-time>0:10</time></div></div>
<div class="key-controls">${[
    ['tap', 'K', t.actionTap, t.tapDesc],
    ['hold', 'K', t.actionHold, t.holdDesc],
    ['back', '←', t.actionBack, t.backDesc],
  ]
    .map(
      ([act, key, title, hint]) =>
        `<button type="button" class="key-row" data-action="${act}" ${act === 'hold' ? 'title="' + t.keyboardHold + '"' : ''}><kbd>${key}</kbd><span><strong>${title}</strong><small>${hint}</small></span></button>`,
    )
    .join('')}</div></div></div></section>
<section id="guide" class="guide wrap"><div class="section-heading"><h2>${t.guideTitle}</h2><p>${t.guideDesc}</p></div><div class="guide-grid"><div class="guide-list">${rows}<p class="guide-more"><a href="/${guidePath}">${guide.label} →</a></p></div><figure class="settings"><div><img src="/assets/settings.webp" width="1000" height="690" loading="lazy" alt="${t.settingsAlt}"></div><figcaption>${t.settingsCaption}</figcaption></figure></div></section>
<section id="install" class="install"><div class="wrap install-inner"><div><h2>${t.installTitle}</h2><p>${t.installCopy}</p></div><div class="stores">${Object.entries(
    stores,
  )
    .map(
      ([name, url]) =>
        `<a class="button store" href="${url}" aria-label="${t.storeAction} ${name}">${storeIcon(name)} ${name}</a>`,
    )
    .join('')}</div></div></section></main>
${footer(t)}
<dialog aria-labelledby="film-title"><div class="dialog-head"><strong id="film-title">${t.filmTitle}</strong><a href="${filmUrl}" target="_blank" rel="noopener">Watch on YouTube</a><button type="button" data-close autofocus aria-label="${t.close}">×</button></div>
<div class="film-player"></div><template data-film-player><iframe src="${filmEmbedUrl}" title="${t.filmTitle}" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></template></dialog></body></html>`
}
await rm(dist, { recursive: true, force: true })
await mkdir(resolve(dist, guidePath), { recursive: true })
await cp(resolve(root, 'assets'), resolve(dist, 'assets'), { recursive: true })
for (const name of ['style.css', 'site.js', '_headers', '_redirects'])
  await copyFile(resolve(root, name), resolve(dist, name))
await copyFile(resolve(root, '../public/icons/icon128.png'), resolve(dist, 'assets/mark.png'))
await copyFile(
  resolve(root, '../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2'),
  resolve(dist, 'assets/geist.woff2'),
)
await copyFile(
  resolve(root, '../node_modules/@fontsource-variable/geist/LICENSE'),
  resolve(dist, 'assets/geist-license.txt'),
)
for (const name of Object.keys(stores)) {
  const badge = await readFile(resolve(root, '../docs/assets/' + name.toLowerCase() + '.svg'), 'utf8')
  const glyph = badge.match(/<g fill="#fff" transform="translate\([^"]*\)">([\s\S]*?)<\/g>/)
  if (!glyph) throw Error('Missing browser icon for ' + name)
  await writeFile(
    resolve(dist, 'assets/' + name.toLowerCase() + '.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 640" fill="#252219">' + glyph[1] + '</svg>',
  )
}
await writeFile(resolve(dist, 'index.html'), page(copy))
await writeFile(
  resolve(dist, guidePath, 'index.html'),
  shell(copy, guidePath) + guideBody() + footer(copy) + '</body></html>',
)
await writeFile(
  resolve(dist, '404.html'),
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Page not found · Shortcut Override</title><link rel="stylesheet" href="/style.css"><main class="wrap error"><h1>Page not found.</h1><a class="button primary" href="/">Back to Shortcut Override</a></main></html>',
)
await writeFile(resolve(dist, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n')
await writeFile(
  resolve(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${origin}/</loc></url>
  <url><loc>${origin}/${guidePath}</loc></url>
</urlset>
`,
)
