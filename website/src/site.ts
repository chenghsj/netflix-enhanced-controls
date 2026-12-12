import { EXTERNAL_LINKS } from '@/shared/external-links'

export const origin = 'https://shortcut-override.chengbase.com'
export const repo = EXTERNAL_LINKS.githubRepository
export const guidePath = '/keyboard-shortcuts/'
export const stores = {
  Chrome: EXTERNAL_LINKS.chromeWebStore.replace(/\/reviews$/, ''),
  Edge: EXTERNAL_LINKS.edgeAddons,
  Firefox: EXTERNAL_LINKS.firefoxAddons.replace(/reviews\/$/, ''),
}
export type Browser = keyof typeof stores
export const browsers = Object.keys(stores) as Browser[]

export function pageFor(path: string) {
  const normalized = path.replace(/\/index\.html$/, '/')
  if (normalized === '/') return 'home'
  if (normalized === guidePath || normalized + '/' === guidePath) return 'guide'
  return 'missing'
}
export type Page = ReturnType<typeof pageFor>
