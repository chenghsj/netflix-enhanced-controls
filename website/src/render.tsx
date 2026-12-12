import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { EXTENSION_NAME } from '@/shared/extension-name'
import { App } from './app'
import { guide } from './guide'
import { origin, guidePath, pageFor, repo, stores } from './site'

export { origin, guidePath }

function Metadata({ path }: { path: string }) {
  const page = pageFor(path)
  if (page === 'missing') {
    return (
      <>
        <title>{`Page not found · ${EXTENSION_NAME}`}</title>
        <meta name="robots" content="noindex" />
      </>
    )
  }
  const url = origin + path
  const isGuide = page === 'guide'
  const title = isGuide ? guide.title : `${EXTENSION_NAME} | Custom Keyboard Shortcuts`
  const description = isGuide
    ? guide.description
    : 'Customize Netflix keyboard shortcuts, hold a key for 2× speed, jump between subtitles and keep captions in Picture-in-Picture. Available for Chrome, Edge and Firefox.'
  const websiteId = origin + '/#website'
  const appId = origin + '/#extension'
  const graph = [
    { '@type': 'WebSite', '@id': websiteId, name: EXTENSION_NAME, url: origin + '/', inLanguage: 'en' },
    {
      '@type': 'WebPage',
      '@id': url + '#page',
      url,
      name: title,
      description,
      inLanguage: 'en',
      isPartOf: { '@id': websiteId },
      ...(isGuide
        ? { about: { '@id': appId }, breadcrumb: { '@id': url + '#breadcrumb' } }
        : { mainEntity: { '@id': appId } }),
    },
    isGuide
      ? {
          '@type': 'BreadcrumbList',
          '@id': url + '#breadcrumb',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: guide.home, item: origin + '/' },
            { '@type': 'ListItem', position: 2, name: guide.label, item: url },
          ],
        }
      : {
          '@type': 'SoftwareApplication',
          '@id': appId,
          name: EXTENSION_NAME,
          url: origin + '/',
          description,
          applicationCategory: 'BrowserApplication',
          applicationSubCategory: 'Browser extension',
          installUrl: Object.values(stores),
          image: origin + '/assets/mark.png',
          screenshot: origin + '/assets/settings.webp',
          sameAs: [repo, ...Object.values(stores)],
        },
  ]
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
    '<',
    '\\u003c',
  )
  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="robots" content="max-image-preview:large" />
      <link rel="canonical" href={url} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={EXTENSION_NAME} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:locale" content="en_US" />
      <meta property="og:image" content={origin + '/assets/share.jpg'} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta
        property="og:image:alt"
        content="Netflix Enhanced Controls and a smiling red TV surrounded by keyboard keys."
      />
      <meta name="twitter:card" content="summary_large_image" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
    </>
  )
}

export function render(path: string) {
  return {
    head: renderToStaticMarkup(<Metadata path={path} />),
    app: renderToString(<App page={pageFor(path)} />),
  }
}
