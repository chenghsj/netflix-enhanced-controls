import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { registerFeatureAnnouncements } from '@/background/feature-announcements'
import { HELP_UI_COPY } from '@/help/help-copy'
import { OptionsApp } from '@/options/options-app'
import { PopupApp } from '@/popup/popup-app'
import { EXTERNAL_LINKS } from '@/shared/external-links'
import { subtitleBackgroundAnnouncement as announcement } from '@/shared/feature-announcements'
import { hideFeatures } from '@/shared/feature-management'
import { DEFAULT_SETTINGS, normalizeSettings } from '@/shared/shortcut-settings'
import { LOCALES } from '@/shared/shortcut-types'
import { saveSettings } from '@/shared/storage'
import { WHATS_NEW_COPY } from './whats-new-copy'
import { WhatsNewPage } from './whats-new-page'

const upgrade = () => announcement.recordInstall(
  { reason: 'update', previousVersion: '0.7.5' } as chrome.runtime.InstalledDetails, '0.7.6',
)

describe('What’s new', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    vi.restoreAllMocks()
  })

  it('keeps history available without a badge on a new install and searches by version or shortcut', async () => {
    await announcement.recordInstall({ reason: 'install' } as chrome.runtime.InstalledDetails, '0.7.6')
    render(<OptionsApp />)
    const news = await screen.findByRole('button', { name: 'What’s new' })
    expect(news).not.toHaveAttribute('aria-keyshortcuts')
    fireEvent.click(news)
    expect(window.location.hash).toBe('#whats-new')
    expect(news).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'User guide' })).not.toHaveAttribute('aria-current')
    expect(screen.getAllByRole('article')).toHaveLength(5)
    expect(screen.getByRole('link', { name: 'Full changelog' })).toBeVisible()
    const search = screen.getByRole('searchbox', { name: 'Search updates or versions…' })
    fireEvent.change(search, { target: { value: '0.7.4' } })
    expect(screen.getAllByRole('article')).toHaveLength(1)
    expect(screen.getByRole('article')).toHaveTextContent('v0.7.4')
    fireEvent.change(search, { target: { value: 'Shift+B' } })
    expect(screen.getByRole('article')).toHaveTextContent('v0.7.6')
    fireEvent.change(search, { target: { value: 'nonexistent' } })
    expect(screen.getByRole('status')).toHaveTextContent('No matching updates')
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.getAllByRole('article')).toHaveLength(5)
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
      fireEvent.click(screen.getByRole('link', { name: 'Open settings' }))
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
    settings.bindings.cycleSubtitleBackground.key = { ...settings.bindings.cycleSubtitleBackground.key, code: 'KeyV', key: 'V' }
    await saveSettings(settings)
    await upgrade()
    render(<OptionsApp />)
    const news = await screen.findByRole('button', { name: /What’s new NEW/ })
    const popup = render(<PopupApp />)
    const card = await screen.findByRole('region', { name: 'Custom subtitle backgrounds' })
    expect(card).toHaveTextContent('Shift + V')
    await waitFor(() => expect(news).toHaveAccessibleName('What’s new'))
    fireEvent.click(within(card).getByRole('button', { name: 'Open settings' }))
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: chrome.runtime.getURL('options.html#subtitle-background') })
    await waitFor(() => expect(card).not.toBeInTheDocument())
    popup.unmount()
    fireEvent.click(news)
    expect(screen.getByText(/Press Shift \+ V/)).toBeVisible()
  })

  it('does not suggest a shortcut already occupied before the upgrade', async () => {
    const settings = normalizeSettings({ version: 33, bindings: { mute: DEFAULT_SETTINGS.bindings.cycleSubtitleBackground } })
    expect(settings.bindings.cycleSubtitleBackground.enabled).toBe(false)
    await saveSettings(settings)
    await upgrade()
    render(<PopupApp />)
    const card = await screen.findByRole('region', { name: 'Custom subtitle backgrounds' })
    expect(card).toHaveTextContent('set a shortcut')
    expect(card).not.toHaveTextContent('Shift + B')
  })

  it('guides users to the feature manager when they have hidden the shortcut', async () => {
    await saveSettings(hideFeatures(DEFAULT_SETTINGS, [{ group: 'general', action: 'cycleSubtitleBackground' }]))
    window.history.replaceState(null, '', '/options.html#whats-new')
    render(<OptionsApp />)
    expect(await screen.findByText('Subtitles → Manage page features → Cycle subtitle background')).toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: 'Open settings' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Manage page features' })[0]).toHaveFocus())
    expect(screen.queryByRole('row', { name: 'Cycle subtitle background' })).not.toBeInTheDocument()
  })

  it.each(LOCALES)('renders the localized release summaries and settings action in %s', locale => {
    const copy = WHATS_NEW_COPY[locale]
    render(<WhatsNewPage locale={locale} settings={DEFAULT_SETTINGS} query="" />)
    expect(screen.getByRole('heading', { name: copy.title })).toBeVisible()
    expect(screen.getByRole('link', { name: copy.history })).toHaveAttribute('href', EXTERNAL_LINKS.githubRepository + '/releases')
    expect(screen.getByRole('link', { name: HELP_UI_COPY[locale].settings })).toHaveAttribute('href', '#subtitle-background')
    expect(screen.getByText(/Shift \+ B/)).toBeVisible()
    for (const text of Object.values(copy.releases)) expect(screen.getByText(text)).toBeVisible()
  })
})
