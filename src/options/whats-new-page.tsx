import { ArrowUpRightIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/app-ui/button'
import { HELP_UI_COPY } from '@/help/help-copy'
import { EXTERNAL_LINKS } from '@/shared/external-links'
import { subtitleBackgroundAnnouncement } from '@/shared/feature-announcements'
import { OPTIONS_PAGE_HASHES, type OptionsLink } from '@/shared/options-navigation'
import { matchesSearchText } from '@/shared/search'
import type { Locale, ShortcutSettings } from '@/shared/shortcut-types'
import { getSubtitleBackgroundNews } from '@/shared/subtitle-background-news'
import { PREVIOUS_RELEASES, WHATS_NEW_COPY } from './whats-new-copy'

type Release = { version: string; title?: string; description: string; settingsPage?: OptionsLink }

export function WhatsNewPage({ locale, settings, query }: {
  locale: Locale
  settings: ShortcutSettings
  query: string
}) {
  const copy = WHATS_NEW_COPY[locale]
  const releases: Release[] = [
    { version: subtitleBackgroundAnnouncement.introducedIn, ...getSubtitleBackgroundNews(locale, settings), settingsPage: 'subtitleBackground' },
    ...PREVIOUS_RELEASES.map(version => ({ version, description: copy.releases[version] })),
  ]
  const visible = releases.filter(({ version, title, description }) => matchesSearchText([`v${version}`, title ?? '', description], query))

  return <section aria-labelledby="whats-new-heading" className="w-full min-w-0">
    <header className="mb-2 flex flex-wrap items-center justify-between gap-3">
      <h2 id="whats-new-heading" className="font-heading text-xl font-semibold">{copy.title}</h2>
      <Button asChild variant="outline" size="sm" className="mr-(--ui-press-x) h-auto min-h-7 max-w-full whitespace-normal">
        <a href={`${EXTERNAL_LINKS.githubRepository}/releases`} target="_blank" rel="noreferrer">
          {copy.history}<ArrowUpRightIcon aria-hidden="true" data-icon="inline-end" />
        </a>
      </Button>
    </header>
    {!visible.length && <p role="status" className="py-10 text-center text-sm text-muted-foreground">{copy.empty}</p>}
    <div className="divide-y divide-border">
      {visible.map(({ version, title, description, settingsPage }) => <article key={version}
        className="grid items-baseline gap-2 py-5 sm:grid-cols-[6rem_1fr]">
        <h3 className="font-mono text-sm font-semibold text-muted-foreground">v{version}</h3>
        <div className="flex min-w-0 flex-col items-start gap-2">
          {title && <h4 className="text-base font-semibold">{title}</h4>}
          <p className="text-sm leading-relaxed">{description}</p>
          {settingsPage && <Button asChild size="sm" className="mt-1">
            <a href={OPTIONS_PAGE_HASHES[settingsPage]}>
              {HELP_UI_COPY[locale].settings}<ChevronRightIcon aria-hidden="true" data-icon="inline-end" />
            </a>
          </Button>}
        </div>
      </article>)}
    </div>
  </section>
}
