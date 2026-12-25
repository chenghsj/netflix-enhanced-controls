import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OptionsApp } from '@/options/options-app'
import { SUBTITLE_ACTIVATION_COPY } from '@/options/subtitle-activation-copy'
import { SUBTITLE_NAVIGATION_COPY } from '@/shared/subtitle-navigation-copy'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { getSettings, saveSettings } from '@/shared/storage'
import { subtitleNavigationAnnouncement } from '@/shared/feature-announcements'
import { recordEligibleUpgrade, selectShortcutCategory, confirmReset } from './options-app.test-support'

describe('OptionsApp subtitle navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('keeps the general S shortcut active and reports the overlap only on subtitle navigation', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.replay = { enabled: true, key: { ...DEFAULT_SETTINGS.bindings.skipIntro.key } }
    await saveSettings(settings)
    render(<OptionsApp />)

    await selectShortcutCategory('Seeking and navigation')
    const row = await screen.findByRole('row', { name: /Skip intro/ })
    expect(within(row).queryByText('Shortcut priority')).not.toBeInTheDocument()
    expect(within(row).getByText('S')).toBeInTheDocument()
    expect(within(row).getByRole('switch', { name: 'Skip intro Enabled' })).toBeChecked()
    await selectShortcutCategory('Sentence jumps and replay')
    const subtitleRow = screen.getByRole('row', { name: /Replay current subtitle/ })
    const badge = within(subtitleRow).getByLabelText('This key is used by Skip intro. Choose another key for subtitle navigation.')
    expect(badge).toHaveTextContent('Shortcut priority')
    expect((await getSettings()).bindings.skipIntro).toEqual(settings.bindings.skipIntro)
  })

  it('matches custom physical keys and modifiers even when the displayed key differs', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.locale = 'zh-TW'
    settings.subtitleNavigation.enabled = true
    settings.bindings.skipIntro.key = { code: 'KeyQ', key: 'q', ctrl: true, alt: true, shift: true, meta: true }
    settings.subtitleNavigation.bindings.next.key = { ...settings.bindings.skipIntro.key, key: 'Ω' }
    await saveSettings(settings)
    render(<OptionsApp />)

    await selectShortcutCategory('進度與跳轉')
    const row = await screen.findByRole('row', { name: /略過片頭/ })
    expect(within(row).getByText('已取代 Netflix：S')).toBeInTheDocument()
    await selectShortcutCategory('逐句跳轉與重播')
    expect(screen.getByLabelText('這個按鍵由「略過片頭」使用，請為字幕導航設定其他按鍵。')).toHaveTextContent('一般快捷鍵優先')
  })

  it.each(['ctrl', 'alt', 'shift', 'meta', 'code'] as const)('does not block subtitle navigation when its %s differs', async field => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.bindings.skipIntro.key = { code: 'KeyQ', key: 'q', ctrl: false, alt: false, shift: false, meta: false }
    settings.subtitleNavigation.bindings.next.key = { ...settings.bindings.skipIntro.key }
    if (field === 'code') settings.subtitleNavigation.bindings.next.key.code = 'KeyR'
    else settings.subtitleNavigation.bindings.next.key[field] = true
    await saveSettings(settings)
    render(<OptionsApp />)

    await selectShortcutCategory('Sentence jumps and replay')
    expect(screen.queryByText('Shortcut priority')).not.toBeInTheDocument()
  })

  it.each(['global', 'subtitle', 'general binding', 'subtitle binding'] as const)('releases the legacy subtitle overlap when %s is disabled', async disabled => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.replay = { enabled: true, key: { ...DEFAULT_SETTINGS.bindings.skipIntro.key } }
    if (disabled === 'global') settings.enabled = false
    if (disabled === 'subtitle') settings.subtitleNavigation.enabled = false
    if (disabled === 'general binding') settings.bindings.skipIntro.enabled = false
    if (disabled === 'subtitle binding') settings.subtitleNavigation.bindings.replay.enabled = false
    await saveSettings(settings)
    render(<OptionsApp />)

    await selectShortcutCategory('Sentence jumps and replay')
    expect(screen.queryByText('Shortcut priority')).not.toBeInTheDocument()
  })

  it('does not show subtitle priority for unsupported Picture-in-Picture', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0'
    )
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.next.key = { ...settings.bindings.pictureInPicture.key }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')

    const row = await screen.findByRole('row', { name: /Picture-in-Picture/ })
    expect(within(row).queryByText('Subtitle priority')).not.toBeInTheDocument()
    expect(within(row).getByRole('switch', { name: 'Picture-in-Picture Enabled' })).toBeDisabled()
  })

  it('refreshes subtitle conflict status without changing the general binding', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.replay = { enabled: true, key: { ...DEFAULT_SETTINGS.bindings.skipIntro.key } }
    await saveSettings(settings)
    render(<OptionsApp />)
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'KeyS' } })

    const row = await screen.findByRole('row', { name: /^Skip intro/ })
    const master = screen.getByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    const general = within(row).getByRole('switch', { name: 'Skip intro Enabled' })
    const subtitleRow = screen.getByRole('row', { name: /Replay current subtitle/ })
    expect(within(subtitleRow).getByText('Shortcut priority')).toBeInTheDocument()
    fireEvent.click(master)
    await waitFor(() => expect(within(subtitleRow).queryByText('Shortcut priority')).not.toBeInTheDocument())
    expect(general).toHaveAttribute('aria-checked', 'true')
    expect((await getSettings()).bindings.skipIntro).toEqual(settings.bindings.skipIntro)
    fireEvent.click(master)
    await waitFor(() => expect(within(subtitleRow).getByText('Shortcut priority')).toBeInTheDocument())
    expect(general).toHaveAttribute('aria-checked', 'true')
    expect((await getSettings()).bindings.skipIntro).toEqual(settings.bindings.skipIntro)
  })

  it('focuses and scrolls to the subtitle section from an announcement without enabling it', async () => {
    await recordEligibleUpgrade()
    window.history.replaceState(null, '', '/options.html#subtitle-navigation')
    try {
      render(<OptionsApp />)
      const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
      await waitFor(() => expect(document.getElementById('subtitle-navigation')).toHaveFocus())
      expect(document.querySelector('label[for="subtitle-navigation-enabled"]')).toHaveTextContent(SUBTITLE_ACTIVATION_COPY.en.enableLabel)
      const guide = screen.getByRole('dialog', { name: 'Sentence jumps and replay' })
      expect(within(guide).getByText(SUBTITLE_ACTIVATION_COPY.en.guide)).toBeInTheDocument()
      expect(document.getElementById('subtitle-navigation')).not.toContainElement(guide)
      expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.guide)).toBeInTheDocument()
      expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.permission)).toBeInTheDocument()
      expect(toggle).toHaveAttribute('aria-describedby', 'subtitle-activation-guide')
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'start' })
      expect(chrome.permissions.request).not.toHaveBeenCalled()
      expect((await subtitleNavigationAnnouncement.getState()).pending).toBe(true)
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  it('requires explicit transfer before a subtitle row can take an enabled general key', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.replay = { enabled: false, key: { ...settings.bindings.skipIntro.key } }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(screen.getByRole('switch', { name: 'Replay current subtitle Enabled' }))
    const popover = await screen.findByRole('dialog')
    expect(popover).toHaveTextContent('This will disable Skip intro.')
    expect((await getSettings()).bindings.skipIntro.enabled).toBe(true)
    expect((await getSettings()).subtitleNavigation.bindings.replay.enabled).toBe(false)
    fireEvent.keyDown(popover, { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings.skipIntro.enabled).toBe(true)
    fireEvent.click(screen.getByRole('switch', { name: 'Replay current subtitle Enabled' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Use this key' }))
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.replay.enabled).toBe(true))
    expect((await getSettings()).bindings.skipIntro.enabled).toBe(false)
    expect((await getSettings()).bindings.mute).toEqual(settings.bindings.mute)
  })

  it('keeps the activation guide after denial and closes it after a successful retry', async () => {
    await recordEligibleUpgrade()
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.resolve(false) as never)
    window.history.replaceState(null, '', '/options.html#subtitle-navigation')
    try {
      render(<OptionsApp />)
      const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
      fireEvent.click(document.querySelector('label[for="subtitle-navigation-enabled"]')!)
      await screen.findByRole('alert')
      expect((await subtitleNavigationAnnouncement.getState()).pending).toBe(true)
      expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
      expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.guide)).toBeInTheDocument()
      expect(toggle).toHaveAttribute('aria-describedby', 'subtitle-activation-guide subtitle-permission-error')
      fireEvent.click(toggle)
      await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
      expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
      expect(toggle).not.toHaveAttribute('aria-describedby')
      fireEvent.click(toggle)
      await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(false))
      expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  it('updates activation guidance when navigating to and away from the subtitle section', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'KeyM' } })
    expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
    try {
      await act(async () => {
        window.history.replaceState(null, '', '/options.html#subtitle-navigation')
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      })
      expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.guide)).toBeInTheDocument()
      expect(document.getElementById('subtitle-navigation')).toHaveFocus()
      expect(screen.getByRole('button', { name: 'Subtitles' })).toHaveAttribute('aria-current', 'page')
      expect(screen.getByRole('searchbox')).toHaveValue('')
      await act(async () => {
        window.history.replaceState(null, '', '/options.html')
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      })
      expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
      expect(chrome.permissions.request).not.toHaveBeenCalled()
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  it.each(['escape', 'outside'] as const)('dismisses the activation popover with %s without enabling subtitles', async method => {
    await recordEligibleUpgrade()
    window.history.replaceState(null, '', '/options.html#subtitle-navigation')
    try {
      render(<OptionsApp />)
      const guide = await screen.findByRole('dialog', { name: 'Sentence jumps and replay' })
      await waitFor(() => expect(document.getElementById('subtitle-navigation')).toHaveFocus())
      if (method === 'escape') fireEvent.keyDown(document.getElementById('subtitle-navigation')!, { key: 'Escape', code: 'Escape' })
      else {
        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' })
        fireEvent.click(document.body)
      }
      await waitFor(() => expect(guide).not.toBeInTheDocument())
      expect(chrome.permissions.request).not.toHaveBeenCalled()
      expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
      expect((await subtitleNavigationAnnouncement.getState()).pending).toBe(true)
      await act(async () => { await saveSettings({ ...(await getSettings()), theme: 'dark' }) })
      expect(screen.queryByRole('dialog', { name: 'Sentence jumps and replay' })).not.toBeInTheDocument()
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  it.each([false, true])('handles the global prerequisite and existing activation on arrival (%s)', async subtitleEnabled => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.enabled = false
    settings.subtitleNavigation.enabled = subtitleEnabled
    await saveSettings(settings)
    window.history.replaceState(null, '', '/options.html#subtitle-navigation')
    try {
      render(<OptionsApp />)
      const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
      expect(toggle).toBeDisabled()
      expect(screen.getByText(SUBTITLE_NAVIGATION_COPY.en.requiresEnabled)).toBeInTheDocument()
      expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
      if (!subtitleEnabled) expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.permission)).toBeInTheDocument()
      else expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.permission)).not.toBeInTheDocument()
      fireEvent.click(screen.getByRole('switch', { name: 'Enable extension' }))
      await waitFor(() => expect(toggle).not.toBeDisabled())
      if (!subtitleEnabled) expect(screen.getByText(SUBTITLE_ACTIVATION_COPY.en.guide)).toBeInTheDocument()
      else expect(screen.queryByText(SUBTITLE_ACTIVATION_COPY.en.guide)).not.toBeInTheDocument()
      expect(chrome.permissions.request).not.toHaveBeenCalled()
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  const subtitleOverlap = () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.playback.enabled = false
    settings.subtitleNavigation.bindings.next.key = { ...settings.subtitleNavigation.bindings.playback.key }
    return settings
  }

  it('moves focus to the conflict owner in the same table and leaves the keys assigned', async () => {
    const saved = await saveSettings(subtitleOverlap())
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('switch', { name: 'Play / pause Enabled' }))
    const popover = await screen.findByRole('dialog')
    fireEvent.click(within(popover).getByRole('link', { name: 'Next subtitle' }))

    const owner = screen.getByRole('switch', { name: 'Next subtitle Enabled' }).closest('tr')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(owner).toHaveFocus()
    expect(await getSettings()).toEqual(saved)
  })

  it('allows reusing a disabled subtitle key and asks before enabling its former owner', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.playback.enabled = false
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Next subtitle' }))
    const editor = screen.getByRole('dialog')
    fireEvent.keyDown(editor, { code: 'KeyW', key: 'w' })
    expect(within(editor).getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.next.key?.code).toBe('KeyW'))
    const saved = await getSettings()
    const toggle = screen.getByRole('switch', { name: 'Play / pause Enabled' })
    fireEvent.click(toggle)
    const popover = await screen.findByRole('dialog', { name: 'W is used by Next subtitle' })
    expect(popover).toHaveTextContent('This will disable Next subtitle.')
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    expect(await getSettings()).toEqual(saved)
    fireEvent.keyDown(popover, { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getSettings()).toEqual(saved)
    expect(toggle).toHaveFocus()
  })

  it.each(['subtitleNavigation', 'general'] as const)('transfers a conflicting %s key only after an explicit choice', async group => {
    const settings = subtitleOverlap()
    settings.bindings.mute = { enabled: false, key: { ...settings.bindings.skipIntro.key } }
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory(group === 'general' ? 'Volume and audio' : 'Sentence jumps and replay')
    const action = group === 'subtitleNavigation' ? 'Play / pause' : 'Mute'
    const other = group === 'subtitleNavigation' ? 'Next subtitle' : 'Skip intro'
    const toggle = await screen.findByRole('switch', { name: `${action} Enabled` })
    vi.mocked(chrome.storage.sync.set).mockClear()
    fireEvent.click(toggle)
    const popover = await screen.findByRole('dialog')
    expect(popover).toHaveTextContent(`This will disable ${other}.`)
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
    fireEvent.click(within(popover).getByRole('button', { name: 'Use this key' }))
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'true'))
    const next = await getSettings()
    if (group === 'subtitleNavigation') {
      expect(next.subtitleNavigation.bindings.playback).toEqual({ ...saved.subtitleNavigation.bindings.playback, enabled: true })
      expect(next.subtitleNavigation.bindings.next).toEqual({ ...saved.subtitleNavigation.bindings.next, enabled: false })
      expect(next.bindings).toEqual(saved.bindings)
    } else {
      expect(next.bindings.mute).toEqual({ ...saved.bindings.mute, enabled: true })
      expect(next.bindings.skipIntro).toEqual({ ...saved.bindings.skipIntro, enabled: false })
      expect(next.subtitleNavigation).toEqual(saved.subtitleNavigation)
    }
    expect(chrome.storage.sync.set).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('changes the key from the popover without disabling its current owner', async () => {
    const settings = await saveSettings(subtitleOverlap())
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('switch', { name: 'Play / pause Enabled' }))
    const popover = await screen.findByRole('dialog')
    fireEvent.click(within(popover).getByRole('button', { name: 'Change key' }))
    const editor = await screen.findByRole('dialog', { name: 'Record shortcut' })
    expect(within(editor).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.keyDown(editor, { key: 'q', code: 'KeyQ' })
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.playback).toMatchObject({ enabled: true, key: { code: 'KeyQ' } }))
    expect((await getSettings()).subtitleNavigation.bindings.next).toEqual(settings.subtitleNavigation.bindings.next)
  })

  it('dismisses a conflict without changes when clicking outside', async () => {
    const saved = await saveSettings(subtitleOverlap())
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('switch', { name: 'Play / pause Enabled' }))
    await screen.findByRole('dialog')
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' })
    fireEvent.click(document.body)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getSettings()).toEqual(saved)
  })

  it('returns focus to the row after cancelling key editing from a conflict', async () => {
    const saved = await saveSettings(subtitleOverlap())
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Play / pause Enabled' })
    fireEvent.click(toggle)
    const popover = await screen.findByRole('dialog')
    fireEvent.click(within(popover).getByRole('button', { name: 'Change key' }))
    const editor = await screen.findByRole('dialog', { name: 'Record shortcut' })
    fireEvent.click(within(editor).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(toggle).toHaveFocus())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await getSettings()).toEqual(saved)
  })

  it('invalidates a pending conflict when settings change in another view', async () => {
    const settings = subtitleOverlap()
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('switch', { name: 'Play / pause Enabled' }))
    await screen.findByRole('dialog')
    settings.subtitleNavigation.enabled = false
    await act(async () => { await saveSettings(settings) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    settings.subtitleNavigation.enabled = true
    await act(async () => { await saveSettings(settings) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Play / pause Enabled' })).toHaveAttribute('aria-checked', 'false')
  })

  it('checks conflicts before a single-row reset changes the key or enables the row', async () => {
    const settings = subtitleOverlap()
    settings.subtitleNavigation.bindings.playback = { enabled: true, key: { ...settings.subtitleNavigation.bindings.playback.key, code: 'KeyQ', key: 'q' } }
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    fireEvent.click(await screen.findByRole('button', { name: 'Reset Play / pause' }))
    await confirmReset()
    const popover = await screen.findByRole('dialog', { name: 'W is used by Next subtitle' })
    expect(await getSettings()).toEqual(saved)
    fireEvent.click(within(popover).getByRole('button', { name: 'Use this key' }))
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.playback.key?.code).toBe('KeyW'))
    expect((await getSettings()).subtitleNavigation.bindings.next.enabled).toBe(false)
  })

  it('undoes edits back to the proposed speed and key when opened from a reset conflict', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.speed.preferred = 2.5
    settings.bindings.mute.key = DEFAULT_SETTINGS.bindings.setPreferredSpeed.key
    settings.bindings.setPreferredSpeed.key = { ...DEFAULT_SETTINGS.bindings.mute.key!, code: 'KeyQ', key: 'q' }
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Playback speed')
    fireEvent.click(await screen.findByRole('button', { name: 'Reset Set preferred speed' }))
    await confirmReset()
    const conflict = await screen.findByRole('dialog', { name: /is used by Mute/ })
    fireEvent.click(within(conflict).getByRole('button', { name: 'Change key' }))

    const editor = within(await screen.findByRole('dialog', { name: 'Preferred speed' }))
    const speed = editor.getByLabelText('Speed')
    const key = editor.getByRole('group', { name: 'Key' })
    const openingKey = key.textContent
    const restore = editor.getByRole('button', { name: 'Undo edits' })
    expect(speed).toHaveValue(DEFAULT_SETTINGS.speed.preferred)
    expect(restore).toBeDisabled()
    fireEvent.change(speed, { target: { value: '3' } })
    fireEvent.keyDown(key, { code: 'KeyQ', key: 'q' })
    expect(restore).toBeEnabled()
    fireEvent.click(restore)
    expect(speed).toHaveValue(DEFAULT_SETTINGS.speed.preferred)
    expect(key.textContent).toBe(openingKey)
    expect(restore).toBeDisabled()
    expect(await getSettings()).toEqual(saved)
  })

  it.each([false, true])('resets replay to unassigned and disabled from enabled=%s without taking over another shortcut', async enabled => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.replay = {
      enabled,
      key: { code: 'KeyQ', key: 'q', ctrl: false, alt: false, shift: false, meta: false },
    }
    settings.subtitleNavigation.bindings.next.key = { ...settings.bindings.skipIntro.key }
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')

    fireEvent.click(await screen.findByRole('button', { name: 'Reset Replay current subtitle' }))
    await confirmReset()

    await waitFor(async () => expect(await getSettings()).toEqual({
      ...saved,
      subtitleNavigation: {
        ...saved.subtitleNavigation,
        bindings: { ...saved.subtitleNavigation.bindings, replay: DEFAULT_SETTINGS.subtitleNavigation.bindings.replay },
      },
    }))
    const row = screen.getByRole('row', { name: /Replay current subtitle/ })
    expect(within(row).getByText('Not set')).toBeInTheDocument()
    expect(within(row).getByRole('switch', { name: 'Replay current subtitle Enabled' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each(['Chrome/140.0', 'Chrome/140.0 Edg/140.0', 'Firefox/156.0'])('requests subtitle access directly from the switch click in %s', async browser => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(`Mozilla/5.0 ${browser}`)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    // Assert before yielding: Firefox requires the request in this user gesture.
    expect(chrome.permissions.request).toHaveBeenCalledExactlyOnceWith({ origins: [
      '*://*.netflix.com/*', 'https://*.nflxvideo.net/*',
    ] })
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(false))
    expect(chrome.permissions.request).toHaveBeenCalledTimes(1)
  })

  it('keeps subtitle settings unchanged after denying access and allows another attempt', async () => {
    const custom = structuredClone(DEFAULT_SETTINGS)
    custom.subtitleNavigation.bindings.next.enabled = false
    custom.subtitleNavigation.bindings.previous.key.code = 'KeyZ'
    const saved = await saveSettings(custom)
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.resolve(false) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent('Subtitle navigation stays off')
    expect(await getSettings()).toEqual(saved)
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation).toEqual({ ...saved.subtitleNavigation, enabled: true }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('recovers from a failed permission request without enabling subtitle navigation', async () => {
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.reject(new Error('API unavailable')) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not request website access')
    expect(toggle).not.toBeDisabled()
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
  })

  it('keeps subtitle approval pending through unrelated settings updates while the extension stays enabled', async () => {
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    await act(async () => { await saveSettings({ ...(await getSettings()), theme: 'dark' }) })
    expect(toggle).toBeDisabled()
    expect(toggle).toHaveAttribute('aria-busy', 'true')
    await act(async () => approve(true))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(true)
    expect((await getSettings()).theme).toBe('dark')
    expect(toggle).not.toBeDisabled()
  })

  it('does not enable subtitles from a stale approval after the global switch was turned off and on', async () => {
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    const global = screen.getByRole('switch', { name: 'Enable extension' })
    fireEvent.click(toggle)
    expect(toggle).toBeDisabled()
    fireEvent.click(toggle)
    expect(chrome.permissions.request).toHaveBeenCalledTimes(1)
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    fireEvent.click(global)
    fireEvent.click(global)
    await act(async () => approve(true))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    expect(toggle).not.toBeDisabled()
  })

  it('invalidates subtitle approval when another view turns the global switch off and on', async () => {
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    const settings = await getSettings()
    await act(async () => {
      await saveSettings({ ...settings, enabled: false })
      await saveSettings({ ...settings, enabled: true })
    })
    await act(async () => approve(true))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    expect(toggle).not.toBeDisabled()
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
  })

  it.each([true, false])('keeps a new permission attempt pending after a stale external approval returns %s', async granted => {
    let approveOld!: (granted: boolean) => void
    let approveNew!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request)
      .mockImplementationOnce(() => new Promise<boolean>(resolve => { approveOld = resolve }) as never)
      .mockImplementationOnce(() => new Promise<boolean>(resolve => { approveNew = resolve }) as never)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    const settings = await getSettings()
    await act(async () => {
      await saveSettings({ ...settings, enabled: false })
      await saveSettings({ ...settings, enabled: true })
    })
    fireEvent.click(toggle)
    expect(chrome.permissions.request).toHaveBeenCalledTimes(2)
    await act(async () => approveOld(granted))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    expect(toggle).toBeDisabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await act(async () => approveNew(true))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(true)
    expect(toggle).not.toBeDisabled()
  })

  it('ignores a permission response after closing the options page', async () => {
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }) as never)
    const { unmount } = render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(toggle)
    unmount()
    await act(async () => approve(true))
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
  })

  it('persists the subtitle navigation master switch and independent row bindings', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const toggle = await screen.findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    await waitFor(() => expect(toggle).not.toBeDisabled())
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    const card = screen.getByRole('group', { name: 'Sentence jumps and replay' })
    expect(within(card).getAllByRole('switch')).toHaveLength(5)
    expect(card).toHaveTextContent('Previous subtitle')
    expect(card).toHaveTextContent('Replay current subtitle')
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
    const nextToggle = within(card).getByRole('switch', { name: 'Next subtitle Enabled' })
    fireEvent.click(nextToggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.next.enabled).toBe(false))
    fireEvent.click(within(card).getByRole('button', { name: 'Edit Next subtitle' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { code: 'KeyN', key: 'n' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.next.key?.code).toBe('KeyN'))
    fireEvent.click(within(card).getByRole('button', { name: 'Reset Next subtitle' }))
    await confirmReset()
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.bindings.next.key?.code).toBe('KeyD'))
    expect((await getSettings()).subtitleNavigation.bindings.next.enabled).toBe(true)
    fireEvent.click(toggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(false))
  })

  it.each([false, true])('resets subtitle bindings while preserving the master switch (%s) and other settings', async enabled => {
    const custom = structuredClone(DEFAULT_SETTINGS)
    custom.enabled = true
    custom.speed.step = 0.5
    custom.bindings.playPause.enabled = false
    custom.subtitleNavigation.enabled = enabled
    custom.subtitleNavigation.bindings.previous.key = { code: 'KeyZ', key: 'z', ctrl: false, alt: false, shift: false, meta: false }
    custom.subtitleNavigation.bindings.next.enabled = false
    custom.subtitleNavigation.bindings.replay.enabled = false
    custom.subtitleNavigation.bindings.playback.key = { code: 'KeyX', key: 'x', ctrl: false, alt: false, shift: false, meta: false }
    const saved = await saveSettings(custom)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const reset = await screen.findByRole('button', { name: 'Reset sentence shortcuts' })
    await waitFor(() => expect(reset).not.toBeDisabled())
    fireEvent.click(reset)
    await confirmReset()
    await waitFor(async () => expect(await getSettings()).toEqual({
      ...saved,
      subtitleNavigation: { ...saved.subtitleNavigation, bindings: DEFAULT_SETTINGS.subtitleNavigation.bindings },
    }))
  })

  it.each(['inline', 'activation guide'] as const)('links the disabled %s to the global switch without enabling it', async surface => {
    const saved = await saveSettings({ ...structuredClone(DEFAULT_SETTINGS), enabled: false })
    window.history.replaceState(null, '', surface === 'inline' ? '/options.html' : '/options.html#subtitle-navigation')
    try {
      render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
      const link = await screen.findByRole('link', { name: SUBTITLE_NAVIGATION_COPY.en.goToGeneralSettings })
      const globalSwitch = screen.getByRole('switch', { name: 'Enable extension' })
      expect(link).toHaveAttribute('href', '#enable-shortcut-override')
      fireEvent.click(link)
      await waitFor(() => expect(globalSwitch).toHaveFocus())
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center' })
      expect(screen.queryByRole('dialog', { name: 'Sentence jumps and replay' })).not.toBeInTheDocument()
      expect(await getSettings()).toEqual(saved)
      expect(chrome.permissions.request).not.toHaveBeenCalled()
      fireEvent.click(globalSwitch)
      await waitFor(() => expect(screen.queryByRole('link', { name: SUBTITLE_NAVIGATION_COPY.en.goToGeneralSettings })).not.toBeInTheDocument())
      expect((await getSettings()).enabled).toBe(true)
    } finally {
      window.history.replaceState(null, '', '/options.html')
    }
  })

  it.each([false, true])('disables subtitle controls under the global switch and preserves their settings (%s)', async enabled => {
    const custom = structuredClone(DEFAULT_SETTINGS)
    custom.subtitleNavigation.enabled = enabled
    custom.subtitleNavigation.bindings.previous.enabled = false
    custom.subtitleNavigation.bindings.next.key = { code: 'KeyN', key: 'n', ctrl: false, alt: false, shift: false, meta: false }
    const saved = await saveSettings(custom)
    render(<OptionsApp />)
    await selectShortcutCategory('Sentence jumps and replay')
    const globalSwitch = await screen.findByRole('switch', { name: 'Enable extension' })
    await waitFor(() => expect(globalSwitch).not.toBeDisabled())
    const card = screen.getByRole('group', { name: 'Sentence jumps and replay' })
    const master = within(card).getByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    fireEvent.click(globalSwitch)
    await waitFor(() => expect(master).toBeDisabled())
    expect(master).toHaveAttribute('aria-checked', String(enabled))
    for (const toggle of within(card).getAllByRole('switch')) expect(toggle).toBeDisabled()
    for (const button of within(card).getAllByRole('button').filter(button => !button.hasAttribute('data-feature-manager-trigger'))) expect(button).toBeDisabled()
    expect(within(card).getByText(SUBTITLE_NAVIGATION_COPY.en.requiresEnabled)).toBeVisible()
    expect((await getSettings()).subtitleNavigation).toEqual(saved.subtitleNavigation)
    fireEvent.click(globalSwitch)
    await waitFor(() => expect(master).not.toBeDisabled())
    expect(master).toHaveAttribute('aria-checked', String(enabled))
    expect(within(card).getByRole('button', { name: 'Edit Next subtitle' })).not.toBeDisabled()
    expect((await getSettings()).subtitleNavigation).toEqual(saved.subtitleNavigation)
  })
})
