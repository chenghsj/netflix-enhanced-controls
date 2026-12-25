import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { EXTENSION_NAME } from '@/shared/extension-name'
import { App } from './app'
import { guides } from './guide'
import { origin, formerName, pages, pageFor, repo, stores } from './site'

export { origin, pages }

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
  const { title, description } = pages[page]
  const url = origin + pages[page].path
  const guide = page === 'home' ? null : guides[page]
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
      ...(guide
        ? { about: { '@id': appId }, breadcrumb: { '@id': url + '#breadcrumb' } }
        : { mainEntity: { '@id': appId } }),
    },
    guide
      ? {
          '@type': 'BreadcrumbList',
          '@id': url + '#breadcrumb',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: origin + '/' },
            { '@type': 'ListItem', position: 2, name: guide.label, item: url },
          ],
        }
      : {
          '@type': 'SoftwareApplication',
          '@id': appId,
          name: EXTENSION_NAME,
          alternateName: formerName,
          isAccessibleForFree: true,
          offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD', url: origin + '/#install' },
          url: origin + '/',
          description,
          applicationCategory: 'BrowserApplication',
          applicationSubCategory: 'Browser extension',
          installUrl: Object.values(stores),
          image: origin + '/assets/mark.png',
          screenshot: origin + '/assets/change-key.webp',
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
      {page === 'home' && (
        <link rel="preload" as="image" href="/assets/platform-poster.webp" fetchPriority="high" />
      )}
      <meta property="og:type" content={guide ? 'article' : 'website'} />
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
        content="A night platform with a Q key and the words: Same show. Your keys."
      />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={origin + '/assets/share.jpg'} />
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
