import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OptionsApp } from '@/options/options-app'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { type ShortcutSettings } from '@/shared/shortcut-types'
import { fitsSettingsStorageLimit, getSettings, saveSettings } from '@/shared/storage'
import { selectShortcutCategory, openHoldControls } from './options-app.test-support'

describe('OptionsApp shortcut editing', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it.each([
    ['Playback', 'Edit Next episode', 'nextEpisode', 'Record shortcut'],
    ['Seeking and navigation', 'Edit Forward / Rewind 10 seconds', 'seekBackward', 'Rewind'],
    ['Subtitles', 'Edit Cycle subtitle size', 'cycleSubtitleSize', 'Key'],
  ] as const)('undoes keyboard-layout changes in %s', async (section, editButton, action, fieldLabel) => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings[action] = {
      enabled: true,
      key: { code: 'KeyY', key: 'y', ctrl: false, alt: false, shift: false, meta: false },
      additionalKeys: [{ code: 'KeyZ', key: 'z', ctrl: false, alt: false, shift: false, meta: false }],
    }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory(section)
    fireEvent.click(await screen.findByRole('button', { name: editButton }))
    const dialog = within(await screen.findByRole('dialog'))
    const [primary, additional] = dialog.getAllByRole('group', { name: fieldLabel })
    const undo = dialog.getByRole('button', { name: 'Undo edits' })
    for (const [field, code, recorded, initial] of [[primary, 'KeyY', 'z', 'Y'], [additional, 'KeyZ', 'y', 'Z']] as const) {
      expect(undo).toBeDisabled()
      fireEvent.keyDown(field, { code, key: recorded })
      expect(field).toHaveTextContent(recorded.toUpperCase())
      expect(undo).toBeEnabled()
      fireEvent.click(undo)
      expect(field).toHaveTextContent(initial)
      expect(undo).toBeDisabled()
    }
  })

  it.each([
    ['播放', '編輯 播放 / 暫停'],
    ['進度與跳轉', '編輯 前進／後退 10 秒'],
    ['播放速度', '編輯 套用常用倍速'],
    ['字幕', '編輯 切換字幕大小'],
    ['字幕', '編輯 切換字幕背景'],
    ['字幕', '編輯 上一句'],
  ])('shows a disabled 還原 button on opening %s / %s', async (section, editButton) => {
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'zh-TW' })
    render(<OptionsApp />)
    await selectShortcutCategory(section)
    fireEvent.click(await screen.findByRole('button', { name: editButton }))
    const dialog = within(await screen.findByRole('dialog'))
    const restore = dialog.getByRole('button', { name: '還原' })
    expect(restore).toBeVisible()
    expect(restore).toBeDisabled()
    const recordingArea = dialog.getAllByRole('group').find(group => group.dataset.slot === 'shortcut-recording')!
    fireEvent.keyDown(recordingArea, { key: 'q', code: 'KeyQ' })
    expect(restore).toBeEnabled()
    fireEvent.click(restore)
    expect(restore).toBeDisabled()
  })

  it('labels an existing Markdown selection correctly and hides it after changing away', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, uiStyle: 'markdown' })
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    const style = await screen.findByRole('combobox', { name: 'Interface style' })
    expect(style).toHaveTextContent('Markdown')
    expect(document.documentElement).toHaveAttribute('data-ui-style', 'markdown')
    fireEvent.click(style)
    fireEvent.click(await screen.findByRole('option', { name: 'Classic' }))
    await waitFor(async () => expect((await getSettings()).uiStyle).toBe('classic'))
    expect(style).toHaveTextContent('Classic')
    fireEvent.click(style)
    expect(screen.queryByRole('option', { name: 'Markdown' })).not.toBeInTheDocument()
  })

  it.each(['primary', 'additional'] as const)('records CapsLock in the %s shortcut field', async field => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('button', { name: 'Edit Next episode' }))
    const dialog = screen.getByRole('dialog')
    if (field === 'additional') fireEvent.click(within(dialog).getByRole('button', { name: 'Add shortcut' }))
    const areas = within(dialog).getAllByRole('group', { name: 'Record shortcut' })
    fireEvent.keyDown(areas[field === 'additional' ? 1 : 0], { key: 'CapsLock', code: 'CapsLock' })
    expect(areas[field === 'additional' ? 1 : 0]).toHaveTextContent('Caps')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const binding = (await getSettings()).bindings.nextEpisode
    expect(field === 'additional' ? binding.additionalKeys?.[0] : binding.key).toMatchObject({ code: 'CapsLock', key: 'CapsLock' })
  })

  it.each([
    { code: 'KeyG', key: 'ㄕ', label: 'G', recorded: 'g' },
    { code: 'KeyG', key: 'き', label: 'G', recorded: 'g' },
    { code: 'KeyG', key: 'ㅎ', label: 'G', recorded: 'g' },
    { code: 'Semicolon', key: 'ㄤ', label: ';', recorded: ';' },
  ])('displays $label and saves it when recording $key', async ({ code, key, label, recorded }) => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('button', { name: 'Edit Next episode' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add shortcut' }))
    const area = within(dialog).getAllByRole('group', { name: 'Record shortcut' })[1]
    fireEvent.keyDown(area, { code, key })

    expect(within(area).getByTitle(label)).toBeVisible()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings.nextEpisode.additionalKeys?.[0]).toMatchObject({ code, key: recorded })
  })

  it.each([
    { action: 'nextEpisode', label: 'Next episode', mediaKey: 'MediaTrackNext' },
    { action: 'previousEpisode', label: 'Previous episode', mediaKey: 'MediaTrackPrevious' },
  ] as const)('records $mediaKey as an additional $label shortcut', async ({ action, label, mediaKey }) => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('button', { name: `Edit ${label}` }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('data-size', 'compact')
    expect(within(dialog).queryByRole('combobox')).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add shortcut' }))
    const areas = within(dialog).getAllByRole('group', { name: 'Record shortcut' })
    expect(areas).toHaveLength(2)
    fireEvent.keyDown(areas[1], { key: mediaKey, code: '' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add shortcut' }))
    expect(within(dialog).getAllByRole('group', { name: 'Record shortcut' })).toHaveLength(3)
    expect(within(dialog).getByRole('button', { name: 'Add shortcut' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove shortcut 3' }))
    expect(within(dialog).getByRole('button', { name: 'Add shortcut' })).toBeEnabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const binding = (await getSettings()).bindings[action]
    expect(binding.key).toEqual(DEFAULT_SETTINGS.bindings[action].key)
    expect(binding.additionalKeys).toEqual([{ code: mediaKey, key: mediaKey, ctrl: false, alt: false, shift: false, meta: false }])
    fireEvent.click(screen.getByRole('button', { name: `Edit ${label}` }))
    expect(within(screen.getByRole('dialog')).getAllByRole('group', { name: 'Record shortcut' })).toHaveLength(2)
  })

  it('lists every occupied key before enabling a shortcut with multiple conflicts', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.nextEpisode = {
      enabled: false, key: settings.bindings.mute.key,
      additionalKeys: [settings.bindings.fullscreen.key!],
    }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('switch', { name: 'Next episode Enabled' }))
    expect(await screen.findByRole('dialog', { name: /M · F.*Mute.*Fullscreen/ })).toBeVisible()
  })

  it('removes, restores and cancels extra shortcut drafts, and rejects duplicates and occupied keys', async () => {
    const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.nextEpisode.additionalKeys = [{ code: 'MediaTrackNext', key: 'MediaTrackNext', ctrl: false, alt: false, shift: false, meta: false }]
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('button', { name: 'Edit Next episode' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove shortcut 2' }))
    expect(within(dialog).getAllByRole('group', { name: 'Record shortcut' })).toHaveLength(1)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo edits' }))
    expect(within(dialog).getAllByRole('group', { name: 'Record shortcut' })).toHaveLength(2)
    const extra = within(dialog).getAllByRole('group', { name: 'Record shortcut' })[1]
    fireEvent.keyDown(extra, { code: 'KeyN', key: 'N', shiftKey: true })
    expect(extra).toHaveAccessibleDescription('This key is already recorded here.')
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.keyDown(extra, { code: 'KeyM', key: 'm' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Add shortcut' }))
    const [first, second, third] = within(dialog).getAllByRole('group', { name: 'Record shortcut' })
    fireEvent.keyDown(third, { code: 'KeyC', key: 'c' })
    expect(first).not.toHaveAttribute('aria-invalid')
    expect(second).toHaveAccessibleDescription('This shortcut is already used by Mute.')
    expect(third).toHaveAccessibleDescription('This shortcut is already used by Toggle subtitles.')
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Clear shortcut' })[0])
    expect(within(dialog).getByText('This shortcut is already used by Mute.')).toBeVisible()
    expect(within(dialog).getByText('This shortcut is already used by Toggle subtitles.')).toBeVisible()
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect((await getSettings()).bindings.nextEpisode).toEqual(settings.bindings.nextEpisode)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Next episode' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove shortcut 1' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings.nextEpisode).toEqual({ enabled: true, key: settings.bindings.nextEpisode.additionalKeys![0] })
  })

  it('saves extra seek keys with the value and keeps them when toggling the pair', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const pair = await screen.findByRole('group', { name: 'Forward / Rewind' })
    fireEvent.click(within(pair).getByRole('button', { name: /^Edit Forward \/ Rewind/ }))
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Add shortcut' })[0])
    fireEvent.keyDown(within(dialog).getAllByRole('group', { name: 'Forward' })[1], { code: 'F20', key: 'F20' })
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '15' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const saved = await getSettings()
    expect(saved.seek.seconds).toBe(15)
    expect(saved.bindings.seekForward.additionalKeys?.[0].code).toBe('F20')
    fireEvent.click(within(pair).getByRole('switch'))
    await waitFor(async () => expect((await getSettings()).bindings.seekForward.enabled).toBe(false))
    expect((await getSettings()).bindings.seekForward.additionalKeys).toEqual(saved.bindings.seekForward.additionalKeys)
  })

  it('expands hold settings from Play / Pause and restores the collapsed state after search', async () => {
    render(<OptionsApp />)
    const controls = await openHoldControls()
    const toggle = screen.getByRole('button', { name: 'Play / Pause' })
    const before = await getSettings()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const table = screen.getByRole('table', { name: 'Play / Pause hold speed' })
    expect(toggle).toHaveAttribute('aria-controls', table.closest('tr')!.id)
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(controls).not.toBeVisible()
    expect(table).not.toBeVisible()
    expect(screen.getByRole('button', { name: 'Edit Play / Pause' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Reset Play / Pause' })).toBeEnabled()
    expect(screen.getByRole('switch', { name: 'Play / Pause Enabled' })).toBeVisible()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Show speed hint' } })
    expect(screen.getByRole('row', { name: 'Play / Pause hold speed' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Edit Play / Pause' })).toBeVisible()
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
    expect(screen.getByRole('button', { name: 'Play / Pause' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('row', { name: 'Play / Pause hold speed' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Play / Pause' }))
    expect(screen.getByRole('row', { name: 'Play / Pause hold speed' })).toBeVisible()
    expect(await getSettings()).toEqual(before)
  })

  it('uses a collapsible nested table for preferred speeds and expands it when adding', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback speed')
    const group = screen.getByRole('group', { name: 'Preferred speed' })
    const nested = within(group).getByRole('table', { name: 'Preferred speed' })
    expect(nested).toHaveAttribute('data-nested', 'true')
    expect(within(nested).getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['Speed', 'Key', 'Enabled', 'Action'])
    fireEvent.click(within(group).getByRole('button', { name: 'Preferred speed' }))
    expect(nested).not.toBeVisible()
    fireEvent.click(within(group).getByRole('button', { name: 'Add preferred speed' }))
    const dialog = await screen.findByRole('dialog', { name: 'Preferred speed' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(nested).toBeVisible())
    fireEvent.click(within(group).getByRole('button', { name: 'Preferred speed' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '1.5' } })
    expect(screen.getByRole('table', { name: 'Preferred speed' })).toBeVisible()
  })

  it('adds two preferred speeds, edits and disables them independently, then removes a group', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback speed')
    for (const [speed, code, key] of [['2', 'Digit2', '2'], ['5', 'Digit3', '3']]) {
      fireEvent.click(screen.getByRole('button', { name: 'Add preferred speed' }))
      const dialog = await screen.findByRole('dialog', { name: 'Preferred speed' })
      fireEvent.change(within(dialog).getByLabelText('Speed'), { target: { value: speed } })
      fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Key' }), { code, key })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    }
    await waitFor(async () => expect((await getSettings()).preferredSpeedShortcuts.map(item => item.speed)).toEqual([2, 5]))
    fireEvent.click(within(screen.getByRole('row', { name: 'Set preferred speed · 2×' })).getByRole('switch'))
    fireEvent.click(screen.getByRole('button', { name: 'Edit Set preferred speed · 2×' }))
    const dialog = await screen.findByRole('dialog', { name: 'Preferred speed' })
    fireEvent.change(within(dialog).getByLabelText('Speed'), { target: { value: '2.5' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => {
      const saved = await getSettings()
      expect(saved.preferredSpeedShortcuts.map(item => item.speed)).toEqual([2.5, 5])
      expect(saved.bindings[saved.preferredSpeedShortcuts[0].id].enabled).toBe(false)
      expect(saved.speed.preferred).toBe(1.5)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Remove preferred speed 2.5×' }))
    let confirmation = await screen.findByRole('dialog', { name: 'Remove preferred speed 2.5×' })
    const beforeDelete = await getSettings()
    expect(beforeDelete.preferredSpeedShortcuts.map(item => item.speed)).toEqual([2.5, 5])
    expect(within(confirmation).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getSettings()).toEqual(beforeDelete)
    fireEvent.click(screen.getByRole('button', { name: 'Remove preferred speed 2.5×' }))
    confirmation = await screen.findByRole('dialog', { name: 'Remove preferred speed 2.5×' })
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Delete' }))
    await waitFor(async () => {
      const saved = await getSettings()
      expect(saved.preferredSpeedShortcuts.map(item => item.speed)).toEqual([5])
      expect(Object.keys(saved.bindings).filter(action => action.startsWith('preferred-speed:'))).toHaveLength(1)
    })
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '5' } })
    expect(screen.getByRole('button', { name: 'Edit Set preferred speed · 5×' })).toBeVisible()
  })

  it('cancels new preferred speeds, blocks key conflicts and rejects stale custom speed edits', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.preferredSpeedShortcuts = [{ id: 'preferred-speed:custom', speed: 2 }]
    settings.bindings['preferred-speed:custom'] = { enabled: true, key: { ...settings.bindings.mute.key, code: 'KeyQ', key: 'q' } }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Playback speed')
    fireEvent.click(screen.getByRole('button', { name: 'Add preferred speed' }))
    const newDialog = await screen.findByRole('dialog', { name: 'Preferred speed' })
    const restore = within(newDialog).getByRole('button', { name: 'Undo edits' })
    expect(restore).toBeDisabled()
    fireEvent.keyDown(within(newDialog).getByRole('group', { name: 'Key' }), { code: 'KeyQ', key: 'q' })
    expect(restore).toBeEnabled()
    expect(within(newDialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(newDialog).toHaveTextContent('Set preferred speed · 2×')
    fireEvent.click(within(newDialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).preferredSpeedShortcuts).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Edit Set preferred speed · 2×' }))
    const dialog = await screen.findByRole('dialog', { name: 'Preferred speed' })
    expect(within(dialog).getByRole('button', { name: 'Undo edits' })).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Speed'), { target: { value: '2.5' } })
    await act(async () => { await saveSettings({ ...settings, preferredSpeedShortcuts: [{ id: 'preferred-speed:custom', speed: 3 }] }) })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(dialog).toHaveTextContent('Settings changed. Reopen this editor.')
  })

  it.each(['Playback', 'Seeking and navigation', 'Subtitle language and appearance', 'Volume and audio', 'Playback speed', 'Sentence jumps and replay'])(
    'displays static keys and keeps a visible edit button in the Actions column for %s shortcuts', async category => {
      if (category === 'Subtitle language and appearance') {
        const settings = structuredClone(DEFAULT_SETTINGS)
        settings.subtitleSizeShortcuts = [{ id: 'subtitle-size:custom', kind: 'fixed', sizes: [150] }]
        settings.bindings['subtitle-size:custom'] = { enabled: true, key: { ...settings.bindings.mute.key, code: 'KeyZ', key: 'z' } }
        await saveSettings(settings)
      }
      render(<OptionsApp />)
      await selectShortcutCategory(category)
      const table = screen.getByRole('table', { name: category })
      const rows = within(table).getAllByRole('row').filter(row => row.closest('table') === table)
      const edits = rows.flatMap(row => {
        const cells = Array.from(row.children).filter(cell => cell.tagName === 'TD')
        if (cells.length !== 4) return []
        expect(within(cells[1] as HTMLElement).queryByRole('button')).not.toBeInTheDocument()
        const edit = within(cells[3] as HTMLElement).getByRole('button', { name: /^Edit / })
        expect(edit).toBeVisible()
        expect(edit.querySelector('svg')).toHaveClass('lucide-pencil')
        return [edit]
      })
      expect(edits.length).toBeGreaterThan(0)
      const row = edits[0].closest('tr')!
      const key = row.children[1].querySelector('kbd')!
      fireEvent.click(key)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      fireEvent.click(edits[0])
      const dialog = await screen.findByRole('dialog')
      expect(dialog).toBeVisible()
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(edits[0]).toHaveFocus())
      fireEvent.click(edits[0])
      expect(await screen.findByRole('dialog')).toBeVisible()
    },
  )

  it('keeps an oversized seek draft open until enough storage is available', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    for (let index = 0; index < 12; index += 1) {
      const id = `seek:00000000-0000-4000-8000-${String(index).padStart(12, '0')}` as const
      settings.seekShortcuts.push({ id, kind: 'relative', value: index + 1 })
      for (const direction of ['backward', 'forward'] as const) {
        settings.bindings[`${id}-${direction}`] = {
          enabled: true,
          key: { code: `F${index + 1}`, key: `F${index + 1}`, ctrl: false, alt: false, shift: direction === 'forward', meta: false },
        }
      }
      if (!fitsSettingsStorageLimit(settings)) {
        settings.seekShortcuts.pop()
        delete settings.bindings[`${id}-backward`]
        delete settings.bindings[`${id}-forward`]
        break
      }
    }
    const capacity = settings.seekShortcuts.length
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Add seek pair' }))
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '17' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyL', key: 'l' })
    const save = within(dialog).getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Settings storage is full')
    vi.mocked(chrome.storage.sync.set).mockClear()
    fireEvent.click(save)
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
    expect(await getSettings()).toEqual(settings)
    expect(dialog).toBeInTheDocument()

    const removed = settings.seekShortcuts.pop()!
    delete settings.bindings[`${removed.id}-backward`]
    delete settings.bindings[`${removed.id}-forward`]
    await act(async () => { await saveSettings(settings) })
    expect(save).toBeEnabled()
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument()
    expect(within(dialog).getByLabelText('Seconds')).toHaveValue(17)
    fireEvent.click(save)
    await waitFor(async () => expect((await getSettings()).seekShortcuts).toHaveLength(capacity))
    expect((await getSettings()).seekShortcuts.at(-1)?.value).toBe(17)
  })

  it('opens the original modal from header Add with a number and both seek keys, without adding an incomplete row', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const relative = await screen.findByRole('group', { name: 'Forward / Rewind' })
    const section = within(relative).getByRole('button', { name: 'Forward / Rewind' })
    const add = within(relative).getByRole('button', { name: 'Add seek pair' })
    expect(add).toHaveTextContent('Add')
    expect(within(relative).queryByRole('spinbutton')).not.toBeInTheDocument()
    fireEvent.click(section)
    expect(add).toBeVisible()
    fireEvent.click(add)
    expect(section).toHaveAttribute('aria-expanded', 'true')
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    const seconds = within(dialog).getByLabelText('Seconds')
    const restore = within(dialog).getByRole('button', { name: 'Undo edits' })
    expect(seconds).toHaveFocus()
    expect(restore).toBeDisabled()
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    expect(restore).toBeEnabled()
    fireEvent.click(restore)
    expect(restore).toBeDisabled()
    fireEvent.change(seconds, { target: { value: '17' } })
    expect(restore).toBeEnabled()
    fireEvent.keyDown(seconds, { code: 'Digit2', key: '2' })
    expect(within(dialog).getByRole('group', { name: 'Rewind' })).toHaveTextContent('Set shortcut')
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
    expect((await getSettings()).seekShortcuts).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect((await getSettings()).seekShortcuts).toEqual([])
    await waitFor(() => expect(add).toHaveFocus())
    fireEvent.click(add)
    expect(within(await screen.findByRole('dialog')).getByLabelText('Seconds')).toHaveValue(10)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('sets percentage and key in one modal and validates the complete entry before saving', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Add percentage shortcut' }))
    let dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    const progress = within(dialog).getByLabelText('Video progress (%)')
    const restore = within(dialog).getByRole('button', { name: 'Undo edits' })
    expect(restore).toBeDisabled()
    fireEvent.change(progress, { target: { value: '37' } })
    expect(restore).toBeEnabled()
    expect(within(dialog).queryByText('Key', { selector: 'label' })).not.toBeInTheDocument()
    const keyField = within(dialog).getByRole('group', { name: 'Key' })
    fireEvent.keyDown(keyField, { code: 'ArrowRight', key: 'ArrowRight' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Forward')
    fireEvent.keyDown(keyField, { code: 'Digit5', key: '5' })
    fireEvent.change(progress, { target: { value: '101' } })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(progress, { target: { value: '37' } })
    expect(within(dialog).queryByText('No conflict detected.')).not.toBeInTheDocument()
    expect((await getSettings()).seekShortcuts).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seekShortcuts).toHaveLength(1))
    const shortcut = (await getSettings()).seekShortcuts[0]
    expect(shortcut).toMatchObject({ kind: 'percentage', value: 37 })
    expect((await getSettings()).bindings[shortcut.id]).toMatchObject({ enabled: true, key: { code: 'Digit5' } })
    expect(screen.queryByRole('spinbutton', { name: '37%' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Edit 37%' }))
    dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    expect(within(dialog).getByRole('button', { name: 'Undo edits' })).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Video progress (%)'), { target: { value: '63' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Key' }), { code: 'Digit6', key: '6' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seekShortcuts[0].value).toBe(63))
    expect((await getSettings()).bindings[shortcut.id].key?.code).toBe('Digit6')
    fireEvent.click(screen.getByRole('switch', { name: '63% Enabled' }))
    await waitFor(async () => expect((await getSettings()).bindings[shortcut.id].enabled).toBe(false))
    fireEvent.click(screen.getByRole('button', { name: 'Remove 63%' }))
    const confirmation = await screen.findByRole('dialog', { name: 'Remove 63%' })
    expect((await getSettings()).bindings[shortcut.id]).toBeDefined()
    fireEvent.keyDown(within(confirmation).getByRole('button', { name: 'Cancel' }), { key: 'Escape', code: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings[shortcut.id]).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Remove 63%' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Remove 63%' })).getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect((await getSettings()).bindings[shortcut.id]).toBeUndefined())
  })

  it('saves a seek pair atomically, supports swapping its keys, and uses one switch for both directions', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const relative = await screen.findByRole('group', { name: 'Forward / Rewind' })
    fireEvent.click(within(relative).getByRole('button', { name: 'Add seek pair' }))
    let dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    const seconds = within(dialog).getByLabelText('Seconds')
    expect(seconds).toHaveAttribute('max', '300')
    fireEvent.change(seconds, { target: { value: '301' } })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(seconds, { target: { value: '300' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyJ', key: 'j' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(within(dialog).getAllByRole('alert')).toHaveLength(2)
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyL', key: 'l' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seekShortcuts).toHaveLength(1))
    const shortcut = (await getSettings()).seekShortcuts[0]
    const backward = `${shortcut.id}-backward` as const, forward = `${shortcut.id}-forward` as const
    let row = within(relative).getByRole('row', { name: 'Forward / Rewind 300 seconds' })
    expect(within(relative).getAllByRole('table')).toHaveLength(1)
    expect(within(row).getAllByRole('switch')).toHaveLength(1)
    fireEvent.click(within(row).getByRole('switch'))
    await waitFor(async () => expect([(await getSettings()).bindings[backward].enabled, (await getSettings()).bindings[forward].enabled]).toEqual([false, false]))
    fireEvent.click(within(row).getByRole('switch'))
    await waitFor(async () => expect([(await getSettings()).bindings[backward].enabled, (await getSettings()).bindings[forward].enabled]).toEqual([true, true]))
    fireEvent.click(within(row).getByRole('button', { name: 'Edit Forward / Rewind 300 seconds' }))
    dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '20' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyL', key: 'l' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyJ', key: 'j' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seekShortcuts[0].value).toBe(20))
    expect((await getSettings()).bindings[backward].key?.code).toBe('KeyL')
    expect((await getSettings()).bindings[forward].key?.code).toBe('KeyJ')
    row = screen.getByRole('row', { name: 'Forward / Rewind 20 seconds' })
    fireEvent.click(within(row).getByRole('button', { name: 'Remove Forward / Rewind 20 seconds' }))
    const confirmation = await screen.findByRole('dialog', { name: 'Remove Forward / Rewind 20 seconds' })
    expect((await getSettings()).bindings[backward]).toBeDefined()
    expect((await getSettings()).bindings[forward]).toBeDefined()
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect((await getSettings()).bindings[backward]).toBeUndefined())
    expect((await getSettings()).bindings[forward]).toBeUndefined()
  })

  it('drags modal seconds within the range and only persists on Save', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Forward / Rewind 10 seconds' }))
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    const label = within(dialog).getByText('Seconds', { selector: 'label' })
    const input = within(dialog).getByLabelText('Seconds')
    expect(input).toHaveAttribute('max', '300')
    fireEvent.pointerDown(label, { button: 0, clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(label, { clientX: 124, pointerId: 1 })
    expect(input).toHaveValue(13)
    fireEvent.pointerCancel(label, { pointerId: 1 })
    expect(input).toHaveValue(10)
    fireEvent.pointerDown(label, { button: 0, clientX: 100, pointerId: 2 })
    fireEvent.pointerMove(label, { clientX: 3000, pointerId: 2 })
    expect(input).toHaveValue(300)
    fireEvent.pointerMove(label, { clientX: -1000, pointerId: 2 })
    expect(input).toHaveValue(1)
    fireEvent.pointerMove(label, { clientX: 116, pointerId: 2 })
    fireEvent.pointerUp(label, { clientX: 116, pointerId: 2 })
    expect(input).toHaveValue(12)
    expect((await getSettings()).seek.seconds).toBe(10)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seek.seconds).toBe(12))
    expect((await getSettings()).bindings.seekBackward).toEqual(DEFAULT_SETTINGS.bindings.seekBackward)
    expect((await getSettings()).bindings.seekForward).toEqual(DEFAULT_SETTINGS.bindings.seekForward)
  })

  it('keeps edits local until Save and restores number and both keys together', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const edit = await screen.findByRole('button', { name: 'Edit Forward / Rewind 10 seconds' })
    fireEvent.click(edit)
    let dialog = await screen.findByRole('dialog')
    const restore = within(dialog).getByRole('button', { name: 'Undo edits' })
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '20' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyL', key: 'l' })
    expect((await getSettings()).seek.seconds).toBe(10)
    fireEvent.click(restore)
    expect(restore).toBeDisabled()
    expect(within(dialog).getByLabelText('Seconds')).toHaveValue(10)
    expect(within(dialog).getByRole('group', { name: 'Rewind' })).toHaveTextContent('←')
    expect(within(dialog).getByRole('group', { name: 'Forward' })).toHaveTextContent('→')
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '20' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect((await getSettings()).seek.seconds).toBe(10)
    fireEvent.click(edit)
    dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '301' } })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  })

  it('checks both pair keys on enable and transfers conflicting keys only after confirmation', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.seekBackward.enabled = false
    settings.bindings.seekForward.enabled = false
    settings.bindings.seekBackward.key = settings.bindings.mute.key
    settings.bindings.seekForward.key = settings.bindings.fullscreen.key
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const toggle = await screen.findByRole('switch', { name: 'Forward / Rewind 10 seconds Enabled' })
    fireEvent.click(toggle)
    expect(toggle).not.toBeChecked()
    expect((await getSettings()).bindings.mute.enabled).toBe(true)
    expect((await getSettings()).bindings.fullscreen.enabled).toBe(true)
    const popover = screen.getByRole('dialog')
    expect(within(popover).getByRole('link', { name: 'Mute' })).toHaveAttribute('href', '#volume')
    expect(within(popover).getByRole('link', { name: 'Fullscreen' })).toHaveAttribute('href', '#playback')
    fireEvent.click(within(popover).getByRole('button', { name: 'Use this key' }))
    await waitFor(async () => expect((await getSettings()).bindings.seekForward.enabled).toBe(true))
    expect((await getSettings()).bindings.seekBackward.enabled).toBe(true)
    expect((await getSettings()).bindings.mute.enabled).toBe(false)
    expect((await getSettings()).bindings.fullscreen.enabled).toBe(false)
  })

  it('clears search and focuses a collapsed seek row when following its conflict link', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.seekForward.enabled = true
    settings.bindings.mute = { enabled: false, key: settings.bindings.seekForward.key }
    const saved = await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Forward / Rewind', expanded: true }))
    expect(screen.queryByRole('row', { name: 'Forward / Rewind 10 seconds' })).not.toBeInTheDocument()

    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'Mute' } })
    fireEvent.click(await screen.findByRole('switch', { name: 'Mute Enabled' }))
    const popover = await screen.findByRole('dialog')
    expect(popover).toHaveTextContent(/This will disable .*Rewind.*Forward/)
    expect(within(popover).getAllByRole('link')).toHaveLength(1)
    fireEvent.click(within(popover).getByRole('link', { name: 'Forward' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(search).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Forward / Rewind', expanded: true })).toBeVisible()
    expect(screen.getByRole('row', { name: 'Forward / Rewind 10 seconds' })).toHaveFocus()
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'center', inline: 'nearest' })
    expect(await getSettings()).toEqual(saved)
  })

  it('dismisses pair conflicts permanently after another view updates settings', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.seekBackward = { ...settings.bindings.seekBackward, enabled: false, key: settings.bindings.mute.key }
    settings.bindings.seekForward.enabled = false
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('switch', { name: 'Forward / Rewind 10 seconds Enabled' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('This will disable Mute')

    await act(async () => { await saveSettings({ ...settings, seek: { seconds: 20 } }) })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await act(async () => { await saveSettings(settings) })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect((await getSettings()).bindings.seekBackward.enabled).toBe(false)
    expect((await getSettings()).bindings.mute.enabled).toBe(true)

    fireEvent.click(screen.getByRole('switch', { name: 'Forward / Rewind 10 seconds Enabled' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent('This will disable Mute')
    await act(async () => { await saveSettings({ ...settings, theme: 'dark' }) })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('changes both keys in the pair conflict modal before enabling and preserves other shortcuts', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.seekBackward = { ...settings.bindings.seekBackward, enabled: false, key: settings.bindings.mute.key }
    settings.bindings.seekForward = { ...settings.bindings.seekForward, enabled: false, key: settings.bindings.fullscreen.key }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('switch', { name: 'Forward / Rewind 10 seconds Enabled' }))
    fireEvent.click(screen.getByRole('button', { name: 'Change key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    expect(within(dialog).getByLabelText('Seconds')).toHaveValue(10)
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '15' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyL', key: 'l' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).bindings.seekBackward.enabled).toBe(true))
    const saved = await getSettings()
    expect(saved.seek.seconds).toBe(15)
    expect(saved.bindings.seekForward.enabled).toBe(true)
    expect(saved.bindings.mute.enabled).toBe(true)
    expect(saved.bindings.fullscreen.enabled).toBe(true)
  })

  it('preserves a disabled pair when saving its number and both keys', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.seekBackward.enabled = false
    settings.bindings.seekForward.enabled = false
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Forward / Rewind 10 seconds' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '15' } })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Rewind' }), { code: 'KeyJ', key: 'j' })
    fireEvent.keyDown(within(dialog).getByRole('group', { name: 'Forward' }), { code: 'KeyL', key: 'l' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await getSettings()).seek.seconds).toBe(15))
    expect((await getSettings()).bindings.seekBackward.enabled).toBe(false)
    expect((await getSettings()).bindings.seekForward.enabled).toBe(false)
  })

  it('rejects stale modal saves after settings change in another view', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Forward / Rewind 10 seconds' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: '20' } })
    await act(async () => { await saveSettings({ ...DEFAULT_SETTINGS, seek: { seconds: 15 } }) })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/settings changed/i)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect((await getSettings()).seek.seconds).toBe(15)
  })

  it('includes custom rows in key transfer with builtin bindings', async () => {
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.seekShortcuts = [{ id: 'seek:percent', kind: 'percentage', value: 25 }]
    settings.bindings['seek:percent'] = { enabled: false, key: settings.bindings.seekForward.key }
    await saveSettings(settings)
    render(<OptionsApp />)
    await selectShortcutCategory('Seeking and navigation')
    const toggle = await screen.findByRole('switch', { name: '25% Enabled' })
    fireEvent.click(toggle)
    expect(toggle).not.toBeChecked()
    fireEvent.click(await screen.findByRole('button', { name: 'Use this key' }))
    await waitFor(async () => {
      const next = await getSettings()
      expect(next.bindings['seek:percent'].enabled).toBe(true)
      expect(next.bindings.seekForward.enabled).toBe(false)
      expect(next.bindings.seekBackward.enabled).toBe(false)
    })
  })
})
