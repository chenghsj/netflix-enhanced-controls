import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerFeatureAnnouncements } from '@/background/feature-announcements'
import { HELP_UI_COPY } from '@/help/help-copy'
import { OptionsApp } from '@/options/options-app'
import { PopupApp } from '@/popup/popup-app'
import { EXTERNAL_LINKS } from '@/shared/external-links'
import { dualSubtitlesAnnouncement, subtitleBackgroundAnnouncement as announcement } from '@/shared/feature-announcements'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import { hideFeatures, SECONDARY_SUBTITLE_TARGET } from '@/shared/feature-management'
import { DEFAULT_SETTINGS, normalizeSettings } from '@/shared/shortcut-settings'
import { LOCALES } from '@/shared/shortcut-types'
import { saveSettings } from '@/shared/storage'
import { WHATS_NEW_COPY } from './whats-new-copy'
import { WhatsNewPage } from './whats-new-page'

const upgrade = (feature = announcement) => feature.recordInstall(
  { reason: 'update', previousVersion: '0.7.5' } as chrome.runtime.InstalledDetails, '0.8.0',
)

describe('What’s new', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    vi.restoreAllMocks()
  })

  it('keeps history available without a badge on a new install and searches by version or shortcut', async () => {
    await announcement.recordInstall({ reason: 'install' } as chrome.runtime.InstalledDetails, '0.8.0')
    render(<OptionsApp />)
    const news = await screen.findByRole('button', { name: 'What’s new' })
    expect(news).not.toHaveAttribute('aria-keyshortcuts')
    fireEvent.click(news)
    expect(window.location.hash).toBe('#whats-new')
    expect(news).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'User guide' })).not.toHaveAttribute('aria-current')
    expect(screen.getAllByRole('article')).toHaveLength(7)
    expect(screen.getByRole('link', { name: 'Full changelog' })).toBeVisible()
    const search = screen.getByRole('searchbox', { name: 'Search updates or versions…' })
    fireEvent.change(search, { target: { value: '0.7.4' } })
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(screen.getByRole('article')).toHaveTextContent('v0.7.4')
    fireEvent.change(search, { target: { value: '0.8.0' } })
    expect(within(screen.getByRole('article')).getAllByRole('link')).toHaveLength(2)
    fireEvent.change(search, { target: { value: 'dual subtitles' } })
    expect(screen.getByRole('article')).toHaveTextContent('v0.8.0')
    expect(screen.queryByText('Custom subtitle backgrounds')).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'Shift+V' } })
    expect(screen.queryByText('Dual subtitles')).not.toBeInTheDocument()
    expect(screen.getByRole('article')).toHaveTextContent('v0.8.0')
    fireEvent.change(search, { target: { value: 'nonexistent' } })
    expect(screen.getByRole('status')).toHaveTextContent('No matching updates')
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.getAllByRole('article')).toHaveLength(7)
    expect(screen.queryByText('NEW')).not.toBeInTheDocument()
  })

  it('clears the toolbar and sidebar after viewing, then links directly to the right shortcut', async () => {
    await upgrade()
    const stop = registerFeatureAnnouncements()
    try {
      const view = render(<OptionsApp />)
      const news = await screen.findByRole('button', { name: /What’s new NEW/ })
      expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: 'NEW' })
      fireEvent.click(news)
      await waitFor(() => expect(news).toHaveAccessibleName('What’s new'))
      await waitFor(() => expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({ text: '' }))
      expect(await announcement.getState()).toEqual({ pending: true, unread: false })
      fireEvent.click(within(screen.getByRole('group', { name: 'Custom subtitle backgrounds' })).getByRole('link', { name: 'Open settings' }))
      expect(await screen.findByRole('row', { name: 'Cycle subtitle background' })).toHaveFocus()
      expect(window.location.hash).toBe('#subtitle-background')
      expect(chrome.storage.sync.set).not.toHaveBeenCalled()
      expect(chrome.permissions.request).not.toHaveBeenCalled()
      view.unmount()
      render(<PopupApp />)
      await screen.findByRole('region', { name: 'Shortcuts' })
      expect(screen.queryByText('Custom subtitle backgrounds')).not.toBeInTheDocument()
    } finally {
      stop()
    }
  })

  it('shows both features once under v0.8.0 and opens the collapsed dual settings without activation', async () => {
    await Promise.all([upgrade(), upgrade(dualSubtitlesAnnouncement)])
    window.history.replaceState(null, '', '/options.html#subtitles')
    render(<OptionsApp />)
    fireEvent.click(await screen.findByRole('button', { name: 'Dual subtitles' }))
    fireEvent.click(await screen.findByRole('button', { name: /What’s new NEW/ }))
    const [newest, previousFix, featureRelease] = screen.getAllByRole('article')
    expect(newest).toHaveTextContent('v0.8.2')
    expect(previousFix).toHaveTextContent('v0.8.1')
    expect(screen.getAllByText('v0.8.0')).toHaveLength(1)
    expect(featureRelease).toHaveTextContent('Custom subtitle backgrounds')
    const dual = within(featureRelease).getByRole('group', { name: 'Dual subtitles' })
    await waitFor(async () => {
      expect((await announcement.getState()).unread).toBe(false)
      expect((await dualSubtitlesAnnouncement.getState()).unread).toBe(false)
    })
    fireEvent.click(within(dual).getByRole('link', { name: 'Open settings' }))
    await screen.findByRole('button', { name: 'Dual subtitles' })
    const group = screen.getByRole('group', { name: 'Dual subtitles' })
    await waitFor(() => expect(group).toHaveFocus())
    expect(group).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('button', { name: 'Dual subtitles' })).toHaveAttribute('aria-expanded', 'true')
    expect(window.location.hash).toBe('#dual-subtitles')
    expect(chrome.permissions.request).not.toHaveBeenCalled()
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
  })

  it('focuses the whole dual subtitle group on a direct link with a language already selected', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' })
    window.history.replaceState(null, '', '/options.html#dual-subtitles')
    render(<OptionsApp />)
    const group = await screen.findByRole('group', { name: 'Dual subtitles' })
    await waitFor(() => expect(group).toHaveFocus())
    expect(within(group).getByRole('button', { name: 'Dual subtitles' })).toHaveAttribute('aria-expanded', 'true')
    expect(within(group).getByRole('switch', { name: 'Dual subtitles Enabled' })).not.toBeChecked()
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('shows a single short instruction for each Traditional Chinese popup announcement', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'zh-TW' })
    await Promise.all([upgrade(), upgrade(dualSubtitlesAnnouncement)])
    render(<PopupApp />)
    const dual = await screen.findByRole('region', { name: '雙語字幕' })
    const background = await screen.findByRole('region', { name: '自訂字幕背景' })
    expect(within(dual).getByText('開啟 Netflix 主字幕，再啟用雙語字幕並選語言。')).toBeVisible()
    expect(within(background).getByText('按 Shift + V 切換主字幕背景深淺。')).toBeVisible()
  })

  it('shares the dual announcement with the popup and uses the configured key', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.secondarySubtitleLanguage = 'ja'
    settings.bindings.toggleSecondarySubtitles = { enabled: true,
      key: { ...settings.bindings.toggleSecondarySubtitles.key, code: 'KeyG', key: 'G' } }
    await saveSettings(settings)
    await upgrade(dualSubtitlesAnnouncement)
    render(<OptionsApp />)
    const news = await screen.findByRole('button', { name: /What’s new NEW/ })
    const popup = render(<PopupApp />)
    const card = await screen.findByRole('region', { name: 'Dual subtitles' })
    expect(within(card).getByText('Press Shift + G to show or hide the second language.')).toBeVisible()
    expect(card).not.toHaveTextContent('Shift + B')
    await waitFor(() => expect(news).toHaveAccessibleName('What’s new'))
    fireEvent.click(within(card).getByRole('button', { name: 'Open settings' }))
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: chrome.runtime.getURL('options.html#dual-subtitles') })
    await waitFor(() => expect(card).not.toBeInTheDocument())
    popup.unmount()
    fireEvent.click(news)
    expect(screen.getByText(/Press Shift \+ G/)).toBeVisible()
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('links to the feature manager when dual subtitles are hidden', async () => {
    await saveSettings(hideFeatures(DEFAULT_SETTINGS, [SECONDARY_SUBTITLE_TARGET]))
    window.history.replaceState(null, '', '/options.html#whats-new')
    render(<OptionsApp />)
    const dual = within(await screen.findByRole('group', { name: 'Dual subtitles' }))
    expect(dual.getByText('Subtitles → Manage page features → Dual subtitles')).toBeVisible()
    fireEvent.click(dual.getByRole('link', { name: 'Open settings' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Manage page features' })[0]).toHaveFocus())
    expect(screen.queryByRole('button', { name: 'Edit Secondary subtitle' })).not.toBeInTheDocument()
  })

  it('waits for a visible history page to acknowledge a direct link', async () => {
    await upgrade()
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    window.history.replaceState(null, '', '/options.html#whats-new')
    render(<OptionsApp />)
    await screen.findByRole('button', { name: /What’s new NEW/ })
    expect((await announcement.getState()).unread).toBe(true)
    visibility.mockReturnValue('visible')
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
    await waitFor(async () => expect((await announcement.getState()).unread).toBe(false))
  })

  it('shows the actual shortcut once in the popup and synchronizes the sidebar', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.cycleSubtitleBackground.key = { ...settings.bindings.cycleSubtitleBackground.key, code: 'KeyJ', key: 'J' }
    await saveSettings(settings)
    await upgrade()
    render(<OptionsApp />)
    const news = await screen.findByRole('button', { name: /What’s new NEW/ })
    const popup = render(<PopupApp />)
    const card = await screen.findByRole('region', { name: 'Custom subtitle backgrounds' })
    expect(card).toHaveTextContent('Shift + J')
    await waitFor(() => expect(news).toHaveAccessibleName('What’s new'))
    fireEvent.click(within(card).getByRole('button', { name: 'Open settings' }))
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: chrome.runtime.getURL('options.html#subtitle-background') })
    await waitFor(() => expect(card).not.toBeInTheDocument())
    popup.unmount()
    fireEvent.click(news)
    expect(screen.getByText(/Press Shift \+ J/)).toBeVisible()
  })

  it('does not suggest a shortcut already occupied before the upgrade', async () => {
    const settings = normalizeSettings({ version: 33, bindings: { mute: DEFAULT_SETTINGS.bindings.cycleSubtitleBackground } })
    expect(settings.bindings.cycleSubtitleBackground.enabled).toBe(false)
    await saveSettings(settings)
    await upgrade()
    render(<PopupApp />)
    const card = await screen.findByRole('region', { name: 'Custom subtitle backgrounds' })
    expect(card).toHaveTextContent('set a shortcut')
    expect(card).not.toHaveTextContent('Shift + V')
  })

  it('guides users to the feature manager when they have hidden the shortcut', async () => {
    await saveSettings(hideFeatures(DEFAULT_SETTINGS, [{ group: 'general', action: 'cycleSubtitleBackground' }]))
    window.history.replaceState(null, '', '/options.html#whats-new')
    render(<OptionsApp />)
    expect(await screen.findByText('Subtitles → Manage page features → Cycle subtitle background')).toBeVisible()
    fireEvent.click(within(screen.getByRole('group', { name: 'Custom subtitle backgrounds' })).getByRole('link', { name: 'Open settings' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Manage page features' })[0]).toHaveFocus())
    expect(screen.queryByRole('row', { name: 'Cycle subtitle background' })).not.toBeInTheDocument()
  })

  it.each(LOCALES)('renders the localized release summaries and settings action in %s', locale => {
    const copy = WHATS_NEW_COPY[locale]
    render(<WhatsNewPage locale={locale} settings={DEFAULT_SETTINGS} query="" />)
    expect(screen.getByRole('heading', { name: copy.title })).toBeVisible()
    expect(screen.getByRole('link', { name: copy.history })).toHaveAttribute('href', EXTERNAL_LINKS.githubRepository + '/releases')
    const featureRelease = within(screen.getAllByRole('article')[2])
    const dual = featureRelease.getByRole('group', { name: SECONDARY_SUBTITLES_COPY[locale].title })
    expect(dual).toHaveTextContent('Netflix')
    expect(dual).not.toHaveTextContent('Shift + B')
    const links = featureRelease.getAllByRole('link', { name: HELP_UI_COPY[locale].settings })
    expect(links.map(link => link.getAttribute('href'))).toEqual(['#dual-subtitles', '#subtitle-background'])
    expect(featureRelease.getByText(/Shift \+ V/)).toBeVisible()
    for (const text of Object.values(copy.releases)) expect(screen.getByText(text)).toBeVisible()
  })
})
