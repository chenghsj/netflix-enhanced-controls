import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OptionsApp } from '@/options/options-app'
import { OPTIONS_SECTION_COPY } from '@/shared/options-navigation'
import { SUBTITLE_NAVIGATION_COPY } from '@/shared/subtitle-navigation-copy'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { LOCALES, type ShortcutSettings } from '@/shared/shortcut-types'
import { getCopy } from '@/shared/i18n'
import { SPEED_SHORTCUT_COPY } from '@/shared/speed-shortcut-copy'
import { getSettings, saveSettings } from '@/shared/storage'
import { focusAsKeyboard, selectShortcutCategory, confirmReset } from './options-app.test-support'

describe('OptionsApp pages, search and dual subtitles', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows one category at a time and keeps navigation out of saved settings', async () => {
    render(<OptionsApp />)
    const playback = await screen.findByRole('button', { name: 'Playback' })
    expect(playback).toHaveAttribute('aria-current', 'page')
    const breadcrumb = screen.getByRole('navigation', { name: 'Shortcuts' })
    expect(within(breadcrumb).getByRole('link', { name: 'Playback' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('table', { name: 'Playback' })).toBeVisible()
    expect(screen.queryByRole('switch', { name: 'Volume up Enabled' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add seek pair' })).not.toBeInTheDocument()
    const before = await getSettings()
    vi.mocked(chrome.storage.sync.set).mockClear()
    await selectShortcutCategory('Volume and audio')
    expect(within(breadcrumb).getByRole('link', { name: 'Volume and audio' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('switch', { name: 'Volume up Enabled' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Next audio language Enabled' })).toBeChecked()
    expect(screen.queryByRole('table', { name: 'Playback' })).not.toBeInTheDocument()
    await selectShortcutCategory('Subtitle language and appearance')
    expect(screen.getByRole('switch', { name: 'Next subtitle language Enabled' })).toBeChecked()
    expect(screen.getByRole('switch', { name: 'Cycle subtitle size Enabled' })).toBeChecked()
    expect(screen.queryByRole('button', { name: 'Add subtitle size shortcut' })).not.toBeInTheDocument()
    const favorites = screen.getByRole('button', { name: 'Favorite subtitles' })
    expect(favorites).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(favorites)
    expect(favorites).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(favorites)
    expect(favorites).toHaveAttribute('aria-expanded', 'true')
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
    expect(await getSettings()).toEqual(before)
  })

  it('searches across categories by action, physical key and modifiers, then restores the selected category', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Volume and audio')
    const search = screen.getByRole('searchbox', { name: 'Search settings, actions or keys…' })
    fireEvent.change(search, { target: { value: 'subtitle' } })
    expect(within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'Search results' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Edit Toggle subtitles' })).toBeVisible()
    expect(screen.queryByRole('switch', { name: 'Volume up Enabled' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'shift+KeyP' } })
    expect(screen.getByRole('button', { name: 'Edit Previous episode' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Next episode' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'Space' } })
    expect(screen.getByRole('button', { name: 'Edit Play / Pause' })).toBeVisible()
    expect(screen.getByRole('row', { name: 'Play / Pause hold speed' })).toBeVisible()
    fireEvent.change(search, { target: { value: 'no-such-shortcut' } })
    expect(screen.getByRole('status')).toHaveTextContent('No settings or shortcuts found')
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(search).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Volume and audio' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('switch', { name: 'Volume up Enabled' })).toBeVisible()
    fireEvent.change(search, { target: { value: 'Space' } })
    fireEvent.keyDown(search, { key: 'Escape' })
    expect(search).toHaveValue('')
    expect(screen.getByRole('switch', { name: 'Volume up Enabled' })).toBeVisible()
  })

  it('saves, searches and reopens favorite audio settings under Volume and audio', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'en' })
    const view = render(<OptionsApp />)
    await selectShortcutCategory('Volume and audio')
    const card = screen.getByRole('group', { name: 'Favorite audio tracks' })
    fireEvent.click(within(card).getByRole('combobox', { name: 'Audio tracks' }))
    const pickerSearch = await screen.findByRole('textbox', { name: 'Language name or code' })
    fireEvent.change(pickerSearch, { target: { value: 'Japanese' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Japanese (ja)' }))
    fireEvent.click(within(card).getByRole('button', { name: 'Add (1)' }))
    await waitFor(async () => expect((await getSettings()).audioFavorites).toEqual([{ language: 'ja', audioDescription: false }]))
    view.unmount()
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    for (const query of ['Favorite audio tracks', '常用音軌 日語', '常用音轨', 'よく使う音声', '자주 쓰는 오디오']) {
      fireEvent.change(search, { target: { value: query } })
      expect(await screen.findByRole('button', { name: 'Remove Japanese' })).toBeVisible()
    }
    fireEvent.click(screen.getByRole('button', { name: 'Remove Japanese' }))
    await waitFor(async () => expect((await getSettings()).audioFavorites).toEqual([]))
  })

  it('finds and edits favorite subtitles from the global search', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, subtitleFavorites: [{ language: 'ja' }] })
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitle language and appearance')
    fireEvent.click(screen.getByRole('button', { name: 'Favorite subtitles' }))
    expect(screen.queryByRole('button', { name: 'Remove Japanese' })).not.toBeInTheDocument()
    const search = await screen.findByRole('searchbox')
    for (const query of [...LOCALES.map(locale => getCopy(locale).subtitleFavorites.title), '常用字幕 日語']) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('button', { name: 'Remove Japanese' })).toBeVisible()
    }
    fireEvent.change(search, { target: { value: '常用字幕' } })
    const favorites = screen.getByRole('group', { name: 'Favorite subtitles' })
    expect(favorites).toBeVisible()
    fireEvent.click(within(favorites).getByRole('button', { name: 'Remove Japanese' }))
    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([]))
  })

  it.each(LOCALES)('finds translated settings sections in the %s interface', async locale => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale })
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    const copy = getCopy(locale)
    fireEvent.change(search, { target: { value: '常用字幕' } })
    expect(screen.getByRole('group', { name: copy.subtitleFavorites.title })).toBeVisible()
    fireEvent.change(search, { target: { value: '範圍與調整幅度' } })
    expect(screen.getByRole('group', { name: SPEED_SHORTCUT_COPY[locale].range })).toBeVisible()
    fireEvent.change(search, { target: { value: 'Theme' } })
    expect(screen.getByRole('combobox', { name: copy.theme })).toBeVisible()
    fireEvent.change(search, { target: { value: '匯出設定' } })
    expect(screen.getByRole('button', { name: copy.exportSettings })).toBeVisible()
  })

  it('finds and edits the speed range inline from the global search', async () => {
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: '範圍與調整幅度' } })
    const range = screen.getByRole('group', { name: 'Range and step' })
    expect(range).toBeVisible()
    expect(within(range).getAllByRole('spinbutton')).toHaveLength(3)
    expect(within(range).queryByRole('button', { name: 'Edit Range and step' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const minimum = within(range).getByRole('spinbutton', { name: 'Lowest speed' })
    fireEvent.change(minimum, { target: { value: '0.5' } })
    fireEvent.blur(minimum)
    await waitFor(async () => expect((await getSettings()).speed.min).toBe(0.5))
    expect(minimum).toHaveValue(0.5)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Speed up' })).not.toBeInTheDocument()
  })

  it('finds an empty percentage group and adds its first shortcut from search', async () => {
    render(<OptionsApp />)
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: '進度跳轉' } })
    expect(screen.getByRole('group', { name: 'Jump to position' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Add percentage shortcut' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Video progress (%)'), { target: { value: '37' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Key' }), { code: 'Digit5', key: '5' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seekShortcuts).toEqual([expect.objectContaining({ kind: 'percentage', value: 37 })]))
    expect(screen.getByRole('button', { name: 'Edit 37%' })).toBeVisible()
  })

  it.each([
    ['介面風格', 'combobox', 'Interface style'],
    ['主題', 'combobox', 'Theme'],
    ['語言', 'combobox', 'Language'],
    ['副字幕語言', 'button', 'Edit Secondary subtitle'],
    ['自動略過片頭', 'switch', 'Automatically skip intro'],
    ['逐句模式', 'button', 'Edit Play / pause'],
    ['匯出設定', 'button', 'Export settings'],
    ['Show speed hint', 'switch', 'Play / Pause hold speed: Show speed hint'],
    ['Enable subtitle navigation shortcuts', 'switch', 'Enable subtitle navigation shortcuts'],
    ['秒數', 'button', 'Edit Forward / Rewind 10 seconds'],
  ])('finds the settings control for %s (%s named %s)', async (query, role, name) => {
    render(<OptionsApp />)
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: query } })
    expect(screen.getByRole(role, { name })).toBeVisible()
  })

  it('edits playback automation in search and returns to the selected category', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Volume and audio')
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: '自動播放與略過' } })
    fireEvent.click(screen.getByRole('switch', { name: 'Automatically skip intro' }))
    await waitFor(async () => expect((await getSettings()).autoSkip.intro).toBe(true))
    expect(screen.queryByRole('button', { name: 'Reset general shortcuts' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(search).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Volume and audio' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('switch', { name: 'Automatically skip intro' })).not.toBeInTheDocument()
  })

  it('matches the current subtitle size cycle by percentage and translated keywords', async () => {
    const settings = { ...DEFAULT_SETTINGS, subtitleSizeCycle: [137, 159], subtitleBackgroundCycle: [23, 67] }
    await saveSettings(settings)
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    for (const query of ['137%', 'Font size 137%', '字幕 137%']) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('button', { name: 'Edit Cycle subtitle size' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Edit Cycle subtitle background' })).toBeNull()
    }
    await act(async () => { await saveSettings({ ...settings, subtitleSizeCycle: [143, 159] }) })
    expect(screen.queryByRole('button', { name: 'Edit Cycle subtitle size' })).toBeNull()
    fireEvent.change(search, { target: { value: '143%' } })
    expect(screen.getByRole('button', { name: 'Edit Cycle subtitle size' })).toBeVisible()
    fireEvent.change(search, { target: { value: '23%' } })
    expect(screen.getByRole('button', { name: 'Edit Cycle subtitle background' })).toBeVisible()
  })

  it('finds custom seek and subtitle-size shortcuts and reflects external binding changes', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.seekShortcuts = [{ id: 'seek:jump', kind: 'percentage', value: 37 }]
    settings.bindings['seek:jump'] = { enabled: true, key: { ...settings.bindings.mute.key, code: 'Digit5', key: '5' } }
    settings.subtitleSizeShortcuts = [{ id: 'subtitle-size:custom', kind: 'fixed', sizes: [150] }]
    settings.bindings['subtitle-size:custom'] = { enabled: true, key: { ...settings.bindings.mute.key, code: 'KeyJ', key: 'j' } }
    await saveSettings(settings)
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: '37%' } })
    expect(screen.getByRole('button', { name: 'Edit 37%' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Forward / Rewind 10 seconds' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'KeyJ' } })
    expect(screen.getByRole('button', { name: /Edit.*150%/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Cycle subtitle size' })).not.toBeInTheDocument()
    settings.bindings['subtitle-size:custom'].key = { ...settings.bindings.mute.key, code: 'KeyY', key: 'y' }
    await act(async () => { await saveSettings(settings) })
    expect(screen.getByRole('status')).toHaveTextContent('No settings or shortcuts found')
    fireEvent.change(search, { target: { value: 'KeyY' } })
    expect(screen.getByRole('button', { name: /Edit.*150%/ })).toBeVisible()
  })

  it('searches translated actions, categories and custom groups regardless of interface language', async () => {
    const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    settings.locale = 'en'
    settings.seekShortcuts = [{ id: 'seek:translated', kind: 'percentage', value: 37 }]
    settings.bindings['seek:translated'] = { enabled: true, key: null }
    settings.subtitleSizeShortcuts = [{ id: 'subtitle-size:translated', kind: 'fixed', sizes: [150] }]
    settings.bindings['subtitle-size:translated'] = { enabled: true, key: null }
    await saveSettings(settings)
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    for (const query of ['字幕', '자막']) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('button', { name: 'Edit Toggle subtitles' })).toBeVisible()
      expect(screen.getByRole('button', { name: 'Edit Previous subtitle' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Edit Mute' })).not.toBeInTheDocument()
    }
    fireEvent.change(search, { target: { value: '画面' } })
    expect(screen.getByRole('button', { name: 'Edit Fullscreen' })).toBeVisible()
    fireEvent.change(search, { target: { value: '进度跳转 37%' } })
    expect(screen.getByRole('button', { name: 'Edit 37%' })).toBeVisible()
    fireEvent.change(search, { target: { value: 'サイズを指定 150%' } })
    expect(screen.getByRole('button', { name: /Edit.*150%/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Cycle subtitle size' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: '長按' } })
    expect(screen.getByRole('row', { name: 'Play / Pause hold speed' })).toBeVisible()
    fireEvent.change(search, { target: { value: '音軌 SHIFT＋KeyD' } })
    expect(screen.getByRole('button', { name: 'Edit Next audio language' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Previous audio language' })).not.toBeInTheDocument()
  })

  it('uses the same language and function aliases as the popup', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'en' })
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    for (const query of ['日語', '일어', 'US English', '불어']) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('button', { name: 'Edit Next subtitle language' })).toBeVisible()
      expect(screen.getByRole('button', { name: 'Edit Previous subtitle language' })).toBeVisible()
      expect(screen.getByRole('button', { name: 'Edit Next audio language' })).toBeVisible()
      expect(screen.getByRole('button', { name: 'Edit Previous audio language' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Edit Toggle subtitles' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Edit Mute' })).not.toBeInTheDocument()
    }
    fireEvent.change(search, { target: { value: '日語 shift+KeyD' } })
    expect(screen.getByRole('button', { name: 'Edit Next audio language' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Previous audio language' })).not.toBeInTheDocument()
    for (const query of ['pause', '暫停', 'resume']) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('button', { name: 'Edit Play / Pause' })).toBeVisible()
    }
    fireEvent.change(search, { target: { value: 'floating player' } })
    expect(screen.getByRole('button', { name: 'Edit Picture-in-Picture' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Fullscreen' })).not.toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'repeat sentence' } })
    expect(screen.getByRole('button', { name: 'Edit Replay current subtitle' })).toBeVisible()
  })

  it('preserves nested seek expansion when switching categories and keeps Add available', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const section = screen.getByRole('button', { name: 'Forward / Rewind' })
    fireEvent.click(section)
    expect(screen.queryByRole('table', { name: 'Forward / Rewind' })).not.toBeInTheDocument()
    await selectShortcutCategory('Playback')
    expect(screen.queryByRole('button', { name: 'Add seek pair' })).not.toBeInTheDocument()
    await selectShortcutCategory('Seeking and navigation')
    expect(screen.getByRole('button', { name: 'Forward / Rewind' })).toHaveAttribute('aria-expanded', 'false')
    const add = screen.getByRole('button', { name: 'Add seek pair' })
    const reopened = screen.getByRole('button', { name: 'Forward / Rewind' })
    fireEvent.click(add)
    expect(reopened).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect((await getSettings()).seekShortcuts).toEqual([])
  })

  it.each(['general', 'seek', 'size'] as const)('returns focus to search when editing a %s key removes its result', async kind => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleSizeShortcuts = [{ id: 'subtitle-size:custom', kind: 'fixed', sizes: [150] }]
    settings.bindings['subtitle-size:custom'] = { enabled: true, key: { ...settings.bindings.mute.key, code: 'KeyJ', key: 'j' } }
    await saveSettings(settings)
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: kind === 'general' ? 'KeyM' : kind === 'seek' ? 'ArrowLeft' : 'KeyJ' } })
    fireEvent.click(screen.getByRole('button', { name: kind === 'general' ? 'Edit Mute' : kind === 'seek' ? 'Edit Forward / Rewind 10 seconds' : /Edit.*150%/ }))
    const dialog = await screen.findByRole('dialog')
    const field = kind === 'seek' ? within(dialog).getByRole('group', { name: 'Rewind' })
      : kind === 'size' ? within(dialog).getByRole('group', { name: 'Key' }) : dialog
    fireEvent.keyDown(field, { code: 'KeyQ', key: 'q' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('status')).toHaveTextContent('No settings or shortcuts found')
    await waitFor(() => expect(search).toHaveFocus())
  })

  it('uses sidebar pages for settings and leaves shortcut search when navigating', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    expect(within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'General settings' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('combobox', { name: 'Language' })).toBeVisible()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    await selectShortcutCategory('Playback preferences')
    expect(within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'Playback preferences' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('switch', { name: 'Automatically skip intro' })).toBeVisible()
    expect(screen.queryByRole('combobox', { name: 'Language' })).not.toBeInTheDocument()
    await selectShortcutCategory('Backup and restore')
    expect(within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'Backup and restore' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: 'Export settings' })).toBeVisible()
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'Space' } })
    expect(screen.getByRole('button', { name: 'Edit Play / Pause' })).toBeVisible()
    await selectShortcutCategory('Subtitle language and appearance')
    expect(search).toHaveValue('')
    expect(screen.getByRole('switch', { name: 'Toggle subtitles Enabled' })).toBeVisible()
  })

  it('integrates subtitle navigation into the shortcut sidebar and search', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.bindings.previous.key = { ...settings.bindings.mute.key, code: 'F8', key: 'F8' }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const section = screen.getByRole('group', { name: 'Sentence jumps and replay' })
    const card = section.closest<HTMLElement>('[data-slot="card"]')!
    expect(card).toContainElement(screen.getByRole('group', { name: 'Subtitle language and appearance' }))
    expect(card).toContainElement(screen.getByRole('heading', { name: 'Sentence jumps and replay' }))
    const header = within(section).getByRole('heading', { name: 'Sentence jumps and replay' }).parentElement!
    expect(header).toContainElement(screen.getByRole('switch', { name: 'Enable subtitle navigation shortcuts' }))
    expect(header).toContainElement(screen.getByRole('button', { name: SUBTITLE_NAVIGATION_COPY.en.resetAll }))
    expect(within(section).getAllByRole('switch')).toHaveLength(5)
    expect(chrome.permissions.request).not.toHaveBeenCalled()
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'F8' } })
    expect(screen.getByRole('button', { name: 'Edit Previous subtitle' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit Next subtitle' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit Previous subtitle' }))
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    fireEvent.keyDown(dialog, { code: 'KeyQ', key: 'q' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(search).toHaveFocus())
    expect(screen.getByRole('status')).toHaveTextContent('No settings or shortcuts found')
    expect((await getSettings()).subtitleNavigation.bindings.previous.key?.code).toBe('KeyQ')
    expect((await getSettings()).bindings).toEqual(settings.bindings)
  })

  it.each(['Enable subtitle navigation shortcuts', 'Dual subtitles Enabled'])(
    'keeps the pending request for %s alive while switching sidebar pages', async name => {
      await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' })
      let approve!: (granted: boolean) => void
      vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }))
      render(<OptionsApp />)
      await selectShortcutCategory('Subtitles')
      const toggle = screen.getByRole('switch', { name })
      fireEvent.click(toggle)
      expect(toggle).toBeDisabled()
      await selectShortcutCategory('General settings')
      await act(async () => approve(true))
      await selectShortcutCategory('Subtitles')
      expect(screen.getByRole('switch', { name })).toBeChecked()
      expect(chrome.permissions.request).toHaveBeenCalledOnce()
      expect((await getSettings()).bindings.toggleSecondarySubtitles).toEqual(DEFAULT_SETTINGS.bindings.toggleSecondarySubtitles)
    },
  )

  it.each(['close', 'reset'])('ignores late dual subtitle approval after %s on another settings page', async action => {
    const initial = { ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' }
    await saveSettings(initial)
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }))
    const view = render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    fireEvent.click(screen.getByRole('switch', { name: 'Dual subtitles Enabled' }))
    await selectShortcutCategory('General settings')
    if (action === 'close') view.unmount()
    else await act(async () => {
      await saveSettings(DEFAULT_SETTINGS)
      await saveSettings(initial)
    })
    await act(async () => approve(true))
    expect(chrome.permissions.request).toHaveBeenCalledOnce()
    expect(await getSettings()).toEqual(initial)
  })

  it.each([true, false])('sets up a second language from the collapsed header with access granted %s', async granted => {
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.resolve(granted))
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const group = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    const disclosure = group.getByRole('button', { name: 'Dual subtitles' })
    fireEvent.click(disclosure)
    const start = group.getByRole('switch', { name: 'Dual subtitles Enabled' })
    fireEvent.click(start)
    const search = await screen.findByRole('textbox', { name: getCopy('en').subtitleFavorites.search })
    expect(search).toHaveFocus()
    expect(screen.queryByRole('dialog', { name: 'Secondary subtitle' })).toBeNull()
    expect(screen.queryByRole('spinbutton', { name: 'Size' })).toBeNull()
    expect(chrome.permissions.request).not.toHaveBeenCalled()
    fireEvent.change(search, { target: { value: 'Japanese' } })
    fireEvent.click(await screen.findByRole('radio', { name: 'Japanese (ja)' }))
    await waitFor(() => expect(search).not.toBeInTheDocument())
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'ja', secondarySubtitlesEnabled: granted,
      bindings: { toggleSecondarySubtitles: DEFAULT_SETTINGS.bindings.toggleSecondarySubtitles },
    }))
    expect(chrome.permissions.request).toHaveBeenCalledOnce()
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')
    const display = group.getByRole('switch', { name: 'Dual subtitles Enabled' })
    expect(display).toHaveAttribute('aria-checked', String(granted))
    if (!granted) expect(await group.findByRole('status')).toHaveTextContent('Allow Netflix subtitle website access')
  })

  it('dismisses the activation picker without changing preferences or requesting access', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const start = screen.getByRole('switch', { name: 'Dual subtitles Enabled' })
    const before = await getSettings()
    for (const method of ['escape', 'off']) {
      fireEvent.click(start)
      const search = await screen.findByRole('textbox', { name: getCopy('en').subtitleFavorites.search })
      expect(search).toHaveValue('')
      if (method === 'escape') {
        fireEvent.change(search, { target: { value: 'ja' } })
        fireEvent.keyDown(search, { key: 'Escape', code: 'Escape' })
      } else {
        const off = screen.getByRole('radio', { name: 'Off' })
        expect(off).toBeChecked()
        fireEvent.click(off)
      }
      await waitFor(() => expect(start).toHaveFocus())
      expect(start).not.toBeChecked()
      expect(await getSettings()).toEqual(before)
      expect(chrome.permissions.request).not.toHaveBeenCalled()
    }
  })

  it('configures the dual subtitle shortcut independently of its language and playback state', async () => {
    const permission = vi.mocked(chrome.permissions.request)
    render(<OptionsApp />)

    await selectShortcutCategory('Subtitles')
    const group = screen.getByRole('group', { name: 'Dual subtitles' })
    const disclosure = within(group).getByRole('button', { name: 'Dual subtitles' })
    const nested = within(group).getByRole('table', { name: 'Dual subtitles' })
    expect(nested).toHaveAttribute('data-nested', 'true')
    expect(within(group).queryByRole('button', { name: 'Choose secondary language' })).toBeNull()
    expect(within(group).getByRole('switch', { name: 'Dual subtitles Enabled' })).not.toBeChecked()
    expect(within(group).getByText('Enabled')).toBeVisible()
    expect(within(nested).getByRole('row', { name: 'Secondary subtitle' }))
      .toAppearBefore(within(nested).getByRole('row', { name: 'Dual subtitle shortcut' }))
    expect(within(nested).getAllByRole('switch')).toHaveLength(1)
    expect(within(nested).getAllByRole('row')).toHaveLength(2)
    expect(disclosure).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(disclosure)
    expect(nested).not.toBeVisible()
    fireEvent.click(disclosure)
    const edit = within(group).getByRole('button', { name: 'Edit Secondary subtitle' })
    fireEvent.click(edit)
    const dialog = within(await screen.findByRole('dialog', { name: 'Secondary subtitle' }))
    const picker = dialog.getByRole('combobox', { name: 'Secondary subtitle language' })
    expect(picker).toHaveFocus()
    expect(dialog.queryByRole('group', { name: 'Record shortcut' })).not.toBeInTheDocument()
    fireEvent.click(picker)
    const languageSearch = await screen.findByRole('textbox', { name: getCopy('en').subtitleFavorites.search })
    fireEvent.change(languageSearch, { target: { value: '繁中' } })
    const traditionalChinese = await screen.findByRole('radio', { name: 'Traditional Chinese (zh-Hant)' })
    fireEvent.keyDown(languageSearch, { key: 'ArrowDown' })
    expect(traditionalChinese).toHaveFocus()
    fireEvent.click(traditionalChinese)
    expect(picker).toHaveTextContent('Traditional Chinese (zh-Hant)')
    expect(picker).toHaveAttribute('aria-expanded', 'false')
    const position = dialog.getByRole('combobox', { name: 'Position' })
    fireEvent.click(position)
    fireEvent.click(await screen.findByRole('option', { name: 'Below primary subtitles' }))
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'Size' }), { target: { value: '115' } })
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'Background' }), { target: { value: '55' } })
    expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: null, secondarySubtitleAppearance: DEFAULT_SETTINGS.secondarySubtitleAppearance,
    })
    expect(dialog.queryByRole('button', { name: /Save only|Save and turn on/ })).toBeNull()
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'zh-Hant', secondarySubtitlesEnabled: false,
      secondarySubtitleAppearance: { position: 'below', sizePercent: 115, backgroundOpacityPercent: 55 },
      bindings: { toggleSecondarySubtitles: DEFAULT_SETTINGS.bindings.toggleSecondarySubtitles },
    }))
    await waitFor(() => expect(edit).toHaveFocus())
    const displayToggle = within(group).getByRole('switch', { name: 'Dual subtitles Enabled' })
    expect(displayToggle).toBeEnabled()
    expect(displayToggle).not.toBeChecked()
    const summary = within(group).getByRole('row', { name: 'Secondary subtitle' })
    for (const value of ['Traditional Chinese (zh-Hant)', 'Below primary subtitles', '115%', '55%']) {
      expect(within(summary).getByText(value)).toBeVisible()
    }
    expect(permission).not.toHaveBeenCalled()

    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: '雙語字幕' } })
    const section = await screen.findByRole('row', { name: 'Dual subtitle shortcut' })
    expect(within(section).getByText('Dual subtitle shortcut')).toBeVisible()
    const toggle = within(section).getByRole('switch', { name: 'Dual subtitle shortcut Enabled' })
    expect(within(section).getByText('B')).toBeVisible()
    expect(toggle).toBeChecked()
    expect(screen.queryByRole('button', { name: 'Edit Toggle subtitles' })).not.toBeInTheDocument()

    fireEvent.click(toggle)
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      bindings: { toggleSecondarySubtitles: { enabled: false } },
      secondarySubtitleLanguage: 'zh-Hant', secondarySubtitlesEnabled: false,
    }))
    const saved = await getSettings()
    await act(async () => { await saveSettings({ ...saved, secondarySubtitlesEnabled: true }) })
    fireEvent.click(toggle)
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      bindings: { toggleSecondarySubtitles: { enabled: true } },
      secondarySubtitleLanguage: 'zh-Hant', secondarySubtitlesEnabled: true,
    }))
    expect(permission).not.toHaveBeenCalled()

    fireEvent.click(within(section).getByRole('button', { name: 'Edit Dual subtitle shortcut' }))
    const editor = await screen.findByRole('dialog')
    fireEvent.keyDown(within(editor).getByRole('group', { name: 'Record shortcut' }), { code: 'KeyG', key: 'G', shiftKey: true })
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).bindings.toggleSecondarySubtitles)
      .toMatchObject({ enabled: true, key: { code: 'KeyG', shift: true } }))
  })

  it('clears a secondary subtitle only on Save and leaves appearance and key settings alone', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.secondarySubtitlesEnabled = true
    settings.secondarySubtitleLanguage = 'ja'
    settings.secondarySubtitleAppearance = { position: 'below', sizePercent: 85, backgroundOpacityPercent: 65 }
    settings.bindings.toggleSecondarySubtitles.enabled = true
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const group = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    const toggle = group.getByRole('switch', { name: 'Dual subtitles Enabled' })
    const edit = group.getByRole('button', { name: 'Edit Secondary subtitle' })
    const findOffOption = async () => {
      const languages = await screen.findByRole('radiogroup', { name: 'Secondary subtitle language' })
      const [first] = within(languages).getAllByRole('radio')
      expect(first).toHaveAccessibleName('Off')
      return first
    }
    for (const action of ['Cancel', 'Save']) {
      fireEvent.click(edit)
      const dialog = within(await screen.findByRole('dialog', { name: 'Secondary subtitle' }))
      const picker = dialog.getByRole('combobox', { name: 'Secondary subtitle language' })
      fireEvent.click(picker)
      const off = await findOffOption()
      fireEvent.click(off)
      expect(picker).toHaveTextContent('Off')
      expect(await getSettings()).toEqual(settings)
      fireEvent.click(dialog.getByRole('button', { name: action }))
      await waitFor(() => expect(edit).toHaveFocus())
      if (action === 'Cancel') expect(toggle).toBeChecked()
    }
    expect(await getSettings()).toEqual({ ...settings, secondarySubtitlesEnabled: false, secondarySubtitleLanguage: null })
    expect(toggle).not.toBeChecked()
    expect(toggle).toBeEnabled()
    fireEvent.click(toggle)
    const off = await findOffOption()
    expect(off).toBeChecked()
    fireEvent.keyDown(off, { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(toggle).toHaveFocus())
    expect(toggle).not.toBeChecked()
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('discards secondary subtitle edits on cancel and preserves concurrent changes on save', async () => {
    const settings = { ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja', secondarySubtitlesEnabled: true }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const edit = screen.getByRole('button', { name: 'Edit Secondary subtitle' })
    fireEvent.click(edit)
    let dialog = within(await screen.findByRole('dialog', { name: 'Secondary subtitle' }))
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'Background' }), { target: { value: '65' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(edit).toHaveFocus())
    expect((await getSettings()).secondarySubtitleAppearance).toEqual(settings.secondarySubtitleAppearance)
    fireEvent.click(edit)
    dialog = within(await screen.findByRole('dialog', { name: 'Secondary subtitle' }))
    expect(dialog.getByRole('spinbutton', { name: 'Background' })).toHaveValue(0)
    fireEvent.change(dialog.getByRole('spinbutton', { name: 'Size' }), { target: { value: '320' } })
    await act(async () => { await saveSettings({ ...settings, secondarySubtitleLanguage: 'ko',
      secondarySubtitleAppearance: { position: 'below', sizePercent: 100, backgroundOpacityPercent: 45 } }) })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'ko', secondarySubtitlesEnabled: true,
      secondarySubtitleAppearance: { position: 'below', sizePercent: 300, backgroundOpacityPercent: 45 },
    }))
  })

  it('resets dual subtitles and their shortcut together from the subtitle header', async () => {
    const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    settings.secondarySubtitlesEnabled = true
    settings.secondarySubtitleLanguage = 'tr'
    settings.secondarySubtitleAppearance = { position: 'below', sizePercent: 55, backgroundOpacityPercent: 60 }
    settings.bindings.toggleSecondarySubtitles = { enabled: false, key: null }
    settings.subtitleFavorites = [{ language: 'ja' }]
    settings.subtitleBackground = 45
    settings.subtitleNavigation.enabled = true
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const group = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    const display = group.getByRole('switch', { name: 'Dual subtitles Enabled' })
    const shortcut = group.getByRole('switch', { name: 'Dual subtitle shortcut Enabled' })
    expect(display).toBeChecked()
    expect(shortcut).not.toBeChecked()
    const reset = screen.getByRole('button', { name: 'Reset general shortcuts' })
    fireEvent.click(reset)
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Reset general shortcuts' })).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(reset).toHaveFocus())
    expect(await getSettings()).toEqual(saved)

    fireEvent.click(reset)
    await confirmReset()
    await waitFor(async () => expect(await getSettings()).toEqual({
      ...saved, bindings: DEFAULT_SETTINGS.bindings,
      secondarySubtitlesEnabled: false, secondarySubtitleLanguage: null,
      secondarySubtitleAppearance: { position: 'above', sizePercent: 100, backgroundOpacityPercent: 0 },
    }))
    expect(display).not.toBeChecked()
    expect(shortcut).toBeChecked()
    const summary = group.getByRole('row', { name: 'Secondary subtitle' })
    for (const value of ['Off', 'Above primary subtitles', '100%', '0%']) expect(within(summary).getByText(value)).toBeVisible()
    expect(group.getByRole('row', { name: 'Dual subtitle shortcut' })).toHaveTextContent(/Shift.*B/)
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('keeps the subtitle defaults disabled when retained sentence keys already use Shift+B and Shift+V', async () => {
    const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.toggleSecondarySubtitles = { enabled: false, key: null }
    settings.bindings.cycleSubtitleBackground = { enabled: false, key: null }
    settings.subtitleNavigation.bindings.previous.key = DEFAULT_SETTINGS.bindings.toggleSecondarySubtitles.key
    settings.subtitleNavigation.bindings.next.additionalKeys = [DEFAULT_SETTINGS.bindings.cycleSubtitleBackground.key]
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    fireEvent.click(screen.getByRole('button', { name: 'Reset general shortcuts' }))
    await confirmReset()
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      subtitleNavigation: settings.subtitleNavigation,
      bindings: {
        toggleSecondarySubtitles: { ...DEFAULT_SETTINGS.bindings.toggleSecondarySubtitles, enabled: false },
        cycleSubtitleBackground: { ...DEFAULT_SETTINGS.bindings.cycleSubtitleBackground, enabled: false },
      },
    }))
  })

  it('resets the dual shortcut and secondary preferences independently after confirmation', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.secondarySubtitleLanguage = 'ja'
    settings.secondarySubtitlesEnabled = true
    settings.secondarySubtitleAppearance = { position: 'below', sizePercent: 55, backgroundOpacityPercent: 60 }
    settings.subtitleBackground = 45
    const shortcut = settings.bindings.toggleSecondarySubtitles
    shortcut.enabled = false
    shortcut.key = { ...shortcut.key, code: 'KeyG', key: 'G' }
    shortcut.additionalKeys = [{ ...shortcut.key, code: 'KeyH', key: 'H' }]
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const group = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    const resetPreferences = group.getByRole('button', { name: 'Reset Secondary subtitle' })
    fireEvent.click(resetPreferences)
    const dialog = await screen.findByRole('dialog', { name: 'Reset Secondary subtitle' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(resetPreferences).toHaveFocus())
    expect(await getSettings()).toEqual(settings)

    fireEvent.click(resetPreferences)
    await confirmReset()
    const reset = { ...DEFAULT_SETTINGS, bindings: settings.bindings, subtitleBackground: 45 }
    await waitFor(async () => expect(await getSettings()).toEqual(reset))
    expect(group.getByRole('switch', { name: 'Dual subtitles Enabled' })).not.toBeChecked()
    expect(group.getByRole('row', { name: 'Secondary subtitle' })).toHaveTextContent('Off')

    await act(async () => { await saveSettings(settings) })
    fireEvent.click(group.getByRole('button', { name: 'Reset Dual subtitle shortcut' }))
    await confirmReset()
    await waitFor(async () => expect(await getSettings()).toEqual({ ...settings, bindings: DEFAULT_SETTINGS.bindings }))
    expect(group.getByRole('switch', { name: 'Dual subtitles Enabled' })).toBeChecked()
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('checks for key conflicts when enabling the dual subtitle shortcut', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.toggleSecondarySubtitles.enabled = false
    settings.bindings.mute.key = settings.bindings.toggleSecondarySubtitles.key
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    fireEvent.click(screen.getByRole('switch', { name: 'Dual subtitle shortcut Enabled' }))
    const conflict = await screen.findByRole('dialog', { name: /is used by Mute/ })
    expect((await getSettings()).bindings.toggleSecondarySubtitles.enabled).toBe(false)
    fireEvent.click(within(conflict).getByRole('button', { name: 'Use this key' }))
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      bindings: { toggleSecondarySubtitles: { enabled: true }, mute: { enabled: false } },
      secondarySubtitlesEnabled: false,
    }))
    expect(chrome.permissions.request).not.toHaveBeenCalled()
  })

  it('keeps the language independent of the toggle recorder and preserves changes made during recording', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' })
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitles')
    const group = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    expect(group.getByRole('row', { name: 'Secondary subtitle' })).toHaveTextContent('Japanese (ja)')
    fireEvent.click(group.getByRole('button', { name: 'Edit Dual subtitle shortcut' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Record shortcut' }))
    expect(dialog.queryByRole('combobox')).toBeNull()
    expect(dialog.queryByRole('separator')).toBeNull()
    const keys = dialog.getByRole('group', { name: 'Record shortcut' })
    expect(keys).toHaveTextContent('B')
    fireEvent.keyDown(keys, { code: 'KeyG', key: 'g' })
    fireEvent.click(dialog.getByRole('button', { name: 'Undo edits' }))
    expect(keys).toHaveTextContent('B')
    fireEvent.keyDown(keys, { code: 'KeyG', key: 'g' })
    await act(async () => { await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ko' }) })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'ko', bindings: { toggleSecondarySubtitles: { key: { code: 'KeyG' } } },
    }))
    expect(group.getByRole('row', { name: 'Secondary subtitle' })).toHaveTextContent('Korean (ko)')
  })

  it('searches, orders and removes subtitle favorites across interface languages', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'zh-TW' })
    render(<OptionsApp />)
    await selectShortcutCategory('字幕語言與外觀')
    const card = await screen.findByRole('group', { name: '常用字幕' })
    const pickLanguage = async (query: string, label: string) => {
      fireEvent.click(within(card).getByRole('combobox', { name: '字幕語言' }))
      fireEvent.change(await screen.findByRole('textbox', { name: '語言名稱或代碼' }), { target: { value: query } })
      fireEvent.click(await screen.findByRole('checkbox', { name: label }))
    }
    const add = within(card).getByRole('button', { name: '加入' })
    await pickLanguage('Japanese', '日文 (ja)')
    expect(within(card).queryByRole('switch')).not.toBeInTheDocument()
    expect(within(card).getAllByRole('combobox')).toHaveLength(1)
    fireEvent.click(add)
    expect(add).toBeDisabled()

    await pickLanguage('zh-Hant', '繁體中文 (zh-Hant)')
    fireEvent.click(add)
    const grip = within(card).getByRole('group', { name: '調整 繁體中文 的順序' })
    act(() => grip.focus())
    fireEvent.keyDown(grip, { key: 'ArrowUp' })

    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([
      { language: 'zh-Hant' },
      { language: 'ja' },
    ]))
    expect(grip).toHaveFocus()
    fireEvent.keyDown(grip, { key: 'ArrowDown' })
    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([
      { language: 'ja' },
      { language: 'zh-Hant' },
    ]))
    expect(grip).toHaveFocus()
    fireEvent.keyDown(grip, { key: 'ArrowDown' })
    expect((await getSettings()).subtitleFavorites.map(item => item.language)).toEqual(['ja', 'zh-Hant'])
    fireEvent.keyDown(grip, { key: 'ArrowUp' })
    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([
      { language: 'zh-Hant' },
      { language: 'ja' },
    ]))
    const settings = await getSettings()
    await act(async () => { await saveSettings({ ...settings, locale: 'en' }) })
    const englishCard = await screen.findByRole('group', { name: 'Favorite subtitles' })
    expect(within(englishCard).getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'Traditional Chinese', 'Japanese',
    ])
    fireEvent.click(within(englishCard).getByRole('button', { name: 'Remove Japanese' }))
    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([
      { language: 'zh-Hant' },
    ]))
  })

  it('previews a favorite drag and only saves the order on drop', async () => {
    const french = { language: 'fr' } as const
    const english = { language: 'en' } as const
    const japanese = { language: 'ja' } as const
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'en', subtitleFavorites: [french, english, japanese] })
    render(<OptionsApp />)
    await selectShortcutCategory('Subtitle language and appearance')
    const card = await screen.findByRole('group', { name: 'Favorite subtitles' })
    card.style.backgroundColor = 'rgb(252, 250, 245)'
    const [first, second, last] = await within(card).findAllByRole('listitem')
    for (const [index, row] of [first, second, last].entries()) {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue({
        top: index * 40, left: 0, width: 300, height: 40, bottom: (index + 1) * 40,
      } as DOMRect)
    }
    const grip = within(first).getByRole('group', { name: 'Reorder French' })
    expect(within(first).getAllByRole('button').map(button => button.getAttribute('aria-label'))).toEqual(['Remove French'])
    const dataTransfer = { setData: vi.fn(), setDragImage: vi.fn() }
    const startDrag = () => {
      const event = createEvent.dragStart(grip, { dataTransfer })
      Object.defineProperty(event, 'clientY', { value: 20 })
      fireEvent(grip, event)
    }
    const dragEvent = (event: Event) => {
      Object.defineProperty(event, 'clientY', { value: 101 })
      fireEvent(last, event)
    }

    startDrag()
    expect(getComputedStyle(dataTransfer.setDragImage.mock.calls[0][0]).backgroundColor)
      .toBe(getComputedStyle(card).backgroundColor)
    dragEvent(createEvent.dragOver(last, { dataTransfer }))
    expect(second.style.transform).toBe('translateY(-40px)')
    expect(last.style.transform).toBe('translateY(-40px)')
    expect(second.style.transition).toContain('transform 200ms')
    expect((await getSettings()).subtitleFavorites).toEqual([french, english, japanese])
    fireEvent.dragEnd(grip, { dataTransfer })
    expect(last.style.transform).toBe('')
    expect((await getSettings()).subtitleFavorites).toEqual([french, english, japanese])

    startDrag()
    dragEvent(createEvent.drop(last, { dataTransfer }))
    await waitFor(async () => expect((await getSettings()).subtitleFavorites).toEqual([english, japanese, french]))
    expect(within(card).getAllByRole('listitem').map(row => row.textContent)).toEqual([
      'English', 'Japanese', 'French',
    ])
  })

  it('shows the four playback preferences together and saves the automation switches independently', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback preferences')
    const intro = await screen.findByRole('switch', { name: 'Automatically skip intro' })
    const recap = screen.getByRole('switch', { name: 'Automatically skip recap' })
    const nextEpisode = screen.getByRole('switch', { name: 'Automatically play next episode' })
    const overlay = screen.getByRole('switch', { name: 'Hide pause overlay' })
    const rows = within(intro.closest<HTMLElement>('[data-slot="field-group"]')!)
    expect(rows.getAllByRole('switch')).toEqual([intro, recap, nextEpisode, overlay])
    expect(rows.queryByRole('heading')).not.toBeInTheDocument()
    expect(nextEpisode).not.toBeChecked()
    fireEvent.click(nextEpisode)
    await waitFor(async () => expect((await getSettings()).autoNextEpisode).toBe(true))
    expect(intro).not.toBeChecked()
    expect(recap).not.toBeChecked()

    fireEvent.click(recap)
    await waitFor(async () => expect((await getSettings()).autoSkip).toEqual({ intro: false, recap: true }))
    fireEvent.click(intro)
    await waitFor(async () => expect((await getSettings()).autoSkip).toEqual({ intro: true, recap: true }))
  })

  it.each(LOCALES)('saves the pause overlay setting in Playback preferences and retains it on reopening in %s', async locale => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale })
    const copy = getCopy(locale)
    const first = render(<OptionsApp />)
    await selectShortcutCategory(OPTIONS_SECTION_COPY[locale].playbackPreferences)
    const toggle = screen.getByRole('switch', { name: copy.hidePauseOverlay })
    expect(toggle).not.toBeChecked()
    expect(screen.queryByText(copy.hidePauseOverlayDescription)).not.toBeInTheDocument()
    const help = screen.getByRole('button', { name: copy.infoLabel.replace('{label}', copy.hidePauseOverlay) })
    focusAsKeyboard(help)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(copy.hidePauseOverlayDescription)
    act(() => help.blur())
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).hidePauseOverlay).toBe(true))
    first.unmount()
    render(<OptionsApp />)
    await selectShortcutCategory(OPTIONS_SECTION_COPY[locale].playbackPreferences)
    expect(screen.getByRole('switch', { name: copy.hidePauseOverlay })).toBeChecked()
  })

  it('finds the pause overlay setting using another interface language and retains its value while globally disabled', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, enabled: false, hidePauseOverlay: false })
    render(<OptionsApp />)
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: '暫停遮罩' } })
    const toggle = screen.getByRole('switch', { name: 'Hide pause overlay' })
    expect(toggle).toBeVisible()
    expect(toggle).toBeDisabled()
    expect(toggle).not.toBeChecked()
    expect((await getSettings()).hidePauseOverlay).toBe(false)
  })
})
