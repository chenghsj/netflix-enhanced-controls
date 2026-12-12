export const EXTERNAL_LINKS = {
  githubRepository: 'https://github.com/chenghsj/netflix-shortcut-override',
  githubNewIssue: 'https://github.com/chenghsj/netflix-shortcut-override/issues/new/choose',
  chromeWebStore:
    'https://chromewebstore.google.com/detail/shortcut-override-for-net/jebnhiecgnchnioahfagmnebdknddbom/reviews',
  edgeAddons:
    'https://microsoftedge.microsoft.com/addons/detail/shortcut-override-for-netflix/ddfnieehcebicbmnejlafjphppdjmdhi',
  firefoxAddons:
    'https://addons.mozilla.org/firefox/addon/70ea1dc7212746bd96bd/reviews/',
  streamDanmakuChromeWebStore:
    'https://chromewebstore.google.com/detail/stream-danmaku/kdiacdhfefjobidmfgjfnemcihgkejhc',
  streamDanmakuMicrosoftEdgeAddons:
    'https://microsoftedge.microsoft.com/addons/detail/stream-danmaku/bangbnionoomjnekkplkdgckenkpkikk',
} as const

export const getStreamDanmakuStoreUrl = (userAgent = globalThis.navigator?.userAgent ?? '') => {
  if (/\bEdg\//.test(userAgent)) {
    return EXTERNAL_LINKS.streamDanmakuMicrosoftEdgeAddons
  }

  return EXTERNAL_LINKS.streamDanmakuChromeWebStore
}

export const getExtensionRatingUrl = (
  userAgent = globalThis.navigator?.userAgent ?? ''
) => {
  if (/\bEdg\/\d/i.test(userAgent)) {
    return EXTERNAL_LINKS.edgeAddons
  }

  if (/\bFirefox\/\d/i.test(userAgent) && !/\bSeamonkey\/\d/i.test(userAgent)) {
    return EXTERNAL_LINKS.firefoxAddons
  }

  return EXTERNAL_LINKS.chromeWebStore
}
