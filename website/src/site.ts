import { EXTENSION_NAME } from '@/shared/extension-name'
import { EXTERNAL_LINKS } from '@/shared/external-links'
import { guides } from './guide'

export const origin = 'https://shortcut-override.chengbase.com'
export const repo = EXTERNAL_LINKS.githubRepository
export const formerName = 'Shortcut Override for Netflix'
export const guidePath = guides.guide.path
export const stores = {
  Chrome: EXTERNAL_LINKS.chromeWebStore.replace(/\/reviews$/, ''),
  Edge: EXTERNAL_LINKS.edgeAddons,
  Firefox: EXTERNAL_LINKS.firefoxAddons.replace(/reviews\/$/, ''),
}
export type Browser = keyof typeof stores
export const browsers = Object.keys(stores) as Browser[]

const home = {
  path: '/',
  title: `${EXTENSION_NAME} | Custom Shortcuts & Subtitles`,
  description:
    'Customize Netflix keyboard shortcuts, hold Space for 2× speed and replay dialogue with a free extension for Chrome, Edge and Firefox. Try the interactive demo.',
} as const
export const pages = { home, ...guides }
type PageKey = keyof typeof pages
export type Page = PageKey | 'missing'
const pageKeys = Object.keys(pages) as PageKey[]

export function pageFor(path: string): Page {
  const normalized = path.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')
  return pageKeys.find((key) => pages[key].path === normalized) ?? 'missing'
}
