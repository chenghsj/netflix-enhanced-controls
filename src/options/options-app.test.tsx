import { act, createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OptionsApp } from '@/options/options-app'
import { EXTERNAL_LINKS } from '@/shared/external-links'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { type ShortcutSettings } from '@/shared/shortcut-types'
import { getCopy } from '@/shared/i18n'
import { createSettingsBackup, serializeSettingsBackup } from '@/shared/settings-backup'
import { getSettings, saveSettings } from '@/shared/storage'
import { focusAsKeyboard, selectShortcutCategory, confirmReset, setSeekInterval, selectSpeedSettings, openHoldControls, openHoldSettings, saveHoldSettings, openPreferredSpeed } from './options-app.test-support'

describe('OptionsApp', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('offers a retry before showing settings when the initial read fails', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, enabled: false })
    vi.mocked(chrome.storage.sync.get).mockImplementationOnce(() => { throw new Error('Storage unavailable') })
    render(<OptionsApp />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load settings')
    expect(screen.queryByRole('switch', { name: 'Enable extension' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByRole('switch', { name: 'Enable extension' })).not.toBeChecked()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the global switch at the top of the sidebar while grouping appearance controls on their page', async () => {
    render(<OptionsApp />)
    expect(await screen.findByRole('searchbox')).not.toHaveFocus()
    await selectShortcutCategory('General settings')
    const title = within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'General settings' })
    const card = title.closest('[data-slot="card"]')
    expect(card).toContainElement(screen.getByRole('combobox', { name: 'Language' }))
    expect(card).toContainElement(screen.getByRole('combobox', { name: 'Interface style' }))
    expect(card).toContainElement(screen.getByRole('combobox', { name: 'Theme' }))
    const enabled = screen.getByRole('switch', { name: 'Enable extension' })
    const sidebarHeader = enabled.closest('[data-slot="sidebar-header"]')
    expect(sidebarHeader).not.toBeNull()
    expect(card).not.toContainElement(enabled)
    const header = screen.getByRole('heading', { name: 'Netflix Enhanced Controls' }).closest('header')
    expect(header).not.toContainElement(enabled)
    for (const action of [
      screen.getByRole('link', { name: 'Open GitHub repository' }),
      screen.getByRole('link', { name: 'Rate this extension in the extension store' }),
      screen.getByRole('combobox', { name: 'Other products' }),
    ]) {
      expect(action.textContent).toBe('')
      expect(action.querySelector('svg')).not.toBeNull()
    }
    expect(screen.queryByRole('navigation', { name: 'General settings' })).not.toBeInTheDocument()
    fireEvent.click(enabled)
    await waitFor(async () => expect((await getSettings()).enabled).toBe(false))
    expect(screen.getByRole('button', { name: 'Enable extension info' })).toBeInTheDocument()
    await selectShortcutCategory('Playback')
    expect(screen.getByRole('button', { name: 'Reset general shortcuts' }).closest('[data-slot="card"]')).not.toContainElement(enabled)
  })

  it('shows extension links and keyboard help for general and playback settings', async () => {
    render(<OptionsApp />)
    expect(await screen.findByText('Netflix Enhanced Controls')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open GitHub repository' })).toHaveAttribute('href', EXTERNAL_LINKS.githubRepository)
    expect(screen.getByRole('link', { name: 'Open a new GitHub issue' })).toHaveAttribute('href', EXTERNAL_LINKS.githubNewIssue)
    expect(screen.getByRole('link', { name: 'Rate this extension in the extension store' })).toHaveAttribute('href', EXTERNAL_LINKS.chromeWebStore)
    expect(screen.getByRole('combobox', { name: 'Other products' })).toBeInTheDocument()
    await selectShortcutCategory('General settings')
    expect(within(screen.getByRole('navigation', { name: 'Settings' })).getByRole('link', { name: 'General settings' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveTextContent('Auto')
    focusAsKeyboard(screen.getByRole('button', { name: 'Enable extension info' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('When off, all extension shortcuts are disabled.')
    await selectShortcutCategory('Playback')
    focusAsKeyboard(screen.getByRole('button', { name: 'Picture-in-Picture info' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Netflix built-in shortcuts do not work in Picture-in-Picture. Use the shortcuts enabled on this page.')
  })

  it('shows inline speed range settings and edits the preferred speed in a dialog', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback speed')
    const table = screen.getByRole('table', { name: 'Playback speed' })
    expect(within(table).queryByRole('spinbutton')).not.toBeInTheDocument()
    const range = screen.getByRole('group', { name: 'Range and step' })
    expect(within(range).getAllByRole('spinbutton')).toHaveLength(3)
    expect(within(range).getByRole('spinbutton', { name: 'Lowest speed' })).toHaveValue(0.25)
    expect(within(range).getByRole('spinbutton', { name: 'Highest speed' })).toHaveValue(3)
    expect(within(range).getByRole('spinbutton', { name: 'Speed adjustment amount' })).toHaveValue(0.25)
    expect(within(range).queryByRole('button', { name: 'Edit Range and step' })).not.toBeInTheDocument()
    expect(range).toHaveAttribute('data-slot', 'card')
    expect(range.parentElement).toBe(table.closest('[data-slot="card"]')!.parentElement)
    expect(screen.queryByText('Playback speed', { selector: '[data-slot="card-title"]' })).not.toBeInTheDocument()
    expect(screen.queryByText('Play / Pause hold speed', { selector: '[data-slot="card-title"]' })).not.toBeInTheDocument()
    expect(range).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Range and step' })).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Set preferred speed' }).closest('tr')).toHaveTextContent('1.5×')
    await selectShortcutCategory('Seeking and navigation')
    expect(screen.getByRole('button', { name: 'Reset seek interval' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Forward / Rewind 10 seconds' })).toBeInTheDocument()
    await selectShortcutCategory('Subtitle language and appearance')
    expect(within(screen.getByText('Toggle subtitles').closest('tr')!).getByText('C')).toBeInTheDocument()

    await selectSpeedSettings()
    expect(screen.getByLabelText('Speed adjustment amount')).toHaveAttribute('step', '0.05')
    expect(screen.getByLabelText('Speed adjustment amount')).toHaveValue(0.25)
    expect(screen.queryByRole('spinbutton', { name: 'Preferred speed' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Lowest speed')).toBeVisible()
    expect(screen.getByLabelText('Lowest speed')).toHaveValue(0.25)
    expect(screen.getByLabelText('Highest speed')).toHaveValue(3)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const preferred = await openPreferredSpeed()
    expect(within(preferred).getByLabelText('Speed')).toHaveValue(1.5)
    fireEvent.click(within(preferred).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('nests hold settings below expanded Play / Pause', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    expect(screen.getByRole('button', { name: 'Play / Pause' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: 'Play / Pause hold speed' })).not.toBeInTheDocument()
    const holdControls = screen.getByRole('row', { name: 'Play / Pause hold speed' })
    expect(holdControls).toBeVisible()
    const holdTable = screen.getByRole('table', { name: 'Play / Pause hold speed' })
    expect(within(holdTable).getAllByRole('columnheader').map(header => header.textContent)).toEqual(['Hold speed', 'Hint', 'Enabled', 'Action'])
    expect(holdTable.closest('tr')!.previousElementSibling).toHaveTextContent('Play / Pause')
    expect(holdControls).toHaveTextContent('2×')
    expect(within(holdControls).getAllByRole('cell')).toHaveLength(4)
    expect(within(holdControls).getByRole('switch', { name: 'Play / Pause hold speed: Enabled' })).toBeChecked()
    expect(within(holdControls).getByRole('switch', { name: 'Play / Pause hold speed: Show speed hint' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Backup and restore' }).closest('[data-slot="sidebar"]')).not.toBeNull()
    const holdInput = await openHoldSettings()
    expect(holdInput).toHaveFocus()
    expect(holdInput).toHaveValue(2)
    expect(holdInput).toHaveAttribute('min', '0.25')
    expect(holdInput).toHaveAttribute('step', '0.05')
    focusAsKeyboard(screen.getByRole('button', { name: 'Hold speed info' }))
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Hold the configured Play / Pause shortcut to temporarily use this speed.')
    expect(within(screen.getByRole('dialog')).queryByRole('switch')).not.toBeInTheDocument()
  })

  it('shows which Netflix keys an enabled remapped shortcut replaces', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        playPause: {
          ...DEFAULT_SETTINGS.bindings.playPause,
          key: { code: 'KeyX', key: 'x', ctrl: false, alt: false, shift: false, meta: false },
        },
        toggleSubtitles: {
          ...DEFAULT_SETTINGS.bindings.toggleSubtitles,
          key: { code: 'KeyV', key: 'v', ctrl: false, alt: false, shift: false, meta: false },
        },
      },
    })
    render(<OptionsApp />)

    const playPauseRow = (await screen.findByText('Play / Pause')).closest('tr')
    expect(within(playPauseRow!).getByText('Replaces Netflix: Space')).toBeInTheDocument()
    await selectShortcutCategory('Subtitle language and appearance')
    const subtitleRow = screen.getByText('Toggle subtitles').closest('tr')
    expect(playPauseRow).not.toBeNull()
    expect(subtitleRow).not.toBeNull()
    expect(
      within(subtitleRow as HTMLElement).queryByText('Replaces Netflix: C')
    ).not.toBeInTheDocument()

    await selectShortcutCategory('Playback')
    fireEvent.click(screen.getByRole('button', { name: 'Edit Play / Pause' }))
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Saving will disable the Netflix keys: Space'
    )
  })

  it('shows Picture-in-Picture as off and disabled on Firefox', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0'
    )
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')

    const pipSwitch = await screen.findByRole('switch', { name: 'Picture-in-Picture Enabled' })
    expect(pipSwitch).toBeDisabled()
    expect(pipSwitch).toHaveAttribute('aria-checked', 'false')

    const pictureInPictureInfo = screen.getByRole('button', { name: 'Picture-in-Picture info' })
    focusAsKeyboard(pictureInPictureInfo)
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Firefox does not support the subtitle-preserving Picture-in-Picture window used by this extension.'
    )
  })

  it('does not reserve the Firefox PiP key when recording another shortcut', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0'
    )
    render(<OptionsApp />)

    fireEvent.click((await screen.findAllByRole('button', { name: /^Edit / }))[0])
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, {
      code: 'KeyP',
      key: 'p',
    })

    expect(within(dialog).queryByText('No conflict detected.')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Save' })).not.toBeDisabled()
  })

  it.each([0.35, 5])('persists speed adjustment amount %sx', async step => {
    render(<OptionsApp />)
    await selectSpeedSettings()

    const stepInput = await screen.findByLabelText('Speed adjustment amount')
    expect(stepInput).toHaveAttribute('max', '5')
    fireEvent.change(stepInput, { target: { value: String(step) } })
    fireEvent.blur(stepInput)

    await waitFor(async () => {
      expect(stepInput).toHaveValue(step)
      expect((await getSettings()).speed.step).toBe(step)
    })
  })

  it('persists numeric changes when dragging an input label', async () => {
    render(<OptionsApp />)
    await selectSpeedSettings()

    const label = await screen.findByText('Speed adjustment amount')
    const stepInput = screen.getByLabelText('Speed adjustment amount')
    fireEvent.pointerDown(label, { button: 0, clientX: 100, pointerId: 1 })
    fireEvent.pointerMove(label, { clientX: 108, pointerId: 1 })
    fireEvent.pointerUp(label, { clientX: 108, pointerId: 1 })

    await waitFor(async () => {
      expect(stepInput).toHaveValue(0.3)
      expect((await getSettings()).speed.step).toBe(0.3)
    })
  })

  it.each([3.35, 5])('saves preferred speed %sx and its shortcut together, independently of the step range', async speed => {
    render(<OptionsApp />)
    const dialog = await openPreferredSpeed()
    expect(dialog).toHaveAttribute('data-size', 'standard')
    expect(within(dialog).queryByText('Key', { selector: 'label' })).not.toBeInTheDocument()
    const input = within(dialog).getByLabelText('Speed')
    const keyField = within(dialog).getByRole('group', { name: 'Key' })
    const originalKey = keyField.textContent
    expect(input).toHaveFocus()
    expect(input).toHaveAccessibleDescription('0.25–5 ×')
    expect(within(dialog).queryByRole('button', { name: 'Speed info' })).not.toBeInTheDocument()
    expect(input).toHaveAttribute('max', '5')
    fireEvent.change(input, { target: { value: String(speed) } })
    fireEvent.keyDown(input, { code: 'Digit3', key: '3' })
    expect(keyField.textContent).toBe(originalKey)
    fireEvent.keyDown(keyField, { code: 'KeyQ', key: 'q' })
    fireEvent.blur(input)
    expect((await getSettings()).speed.preferred).toBe(1.5)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => {
      const saved = await getSettings()
      expect(saved.speed).toEqual({ ...DEFAULT_SETTINGS.speed, preferred: speed })
      expect(saved.bindings.setPreferredSpeed).toMatchObject({ key: { code: 'KeyQ' }, enabled: true })
    })
    expect(screen.getByRole('button', { name: 'Edit Set preferred speed' }).closest('tr')).toHaveTextContent(`${speed}×`)
  })

  it('restores and clamps preferred-speed drafts without saving until confirmed', async () => {
    render(<OptionsApp />)
    const dialog = await openPreferredSpeed()
    const input = within(dialog).getByLabelText('Speed')
    fireEvent.change(input, { target: { value: '' } })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.blur(input)
    expect(input).toHaveValue(1.5)
    fireEvent.change(input, { target: { value: '8' } })
    fireEvent.blur(input)
    expect(input).toHaveValue(5)
    fireEvent.change(input, { target: { value: '0.1' } })
    fireEvent.blur(input)
    expect(input).toHaveValue(0.25)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).speed.preferred).toBe(1.5)
  })

  it('restores both preferred-speed drafts and blocks conflicting shortcut assignments', async () => {
    render(<OptionsApp />)
    const dialog = await openPreferredSpeed()
    const input = within(dialog).getByLabelText('Speed')
    const keyField = within(dialog).getByRole('group', { name: 'Key' })
    const originalKey = keyField.textContent
    fireEvent.change(input, { target: { value: '2.5' } })
    fireEvent.keyDown(keyField, { code: 'KeyC', key: 'c' })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Toggle subtitles')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Undo edits' }))
    expect(input).toHaveValue(1.5)
    expect(keyField.textContent).toBe(originalKey)
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.change(input, { target: { value: '2' } })
    fireEvent.keyDown(keyField, { code: 'KeyQ', key: 'q' })
    fireEvent.keyDown(keyField, { code: 'Tab', key: 'Tab' })
    expect(keyField).toHaveTextContent('Q')
    fireEvent.keyDown(keyField, { code: 'Escape', key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).speed.preferred).toBe(1.5)
    expect((await getSettings()).bindings.setPreferredSpeed).toEqual(DEFAULT_SETTINGS.bindings.setPreferredSpeed)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Set preferred speed' })).toHaveFocus())
  })

  it('keeps a disabled preferred shortcut disabled when its speed is edited', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, bindings: { ...DEFAULT_SETTINGS.bindings,
      setPreferredSpeed: { ...DEFAULT_SETTINGS.bindings.setPreferredSpeed, enabled: false } } })
    render(<OptionsApp />)
    const dialog = await openPreferredSpeed()
    fireEvent.change(within(dialog).getByLabelText('Speed'), { target: { value: '2.5' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(async () => {
      const saved = await getSettings()
      expect(saved.speed.preferred).toBe(2.5)
      expect(saved.bindings.setPreferredSpeed.enabled).toBe(false)
    })
  })

  it('does not overwrite a preferred speed changed elsewhere while its editor is open', async () => {
    render(<OptionsApp />)
    const dialog = await openPreferredSpeed()
    fireEvent.change(within(dialog).getByLabelText('Speed'), { target: { value: '2.5' } })
    await act(async () => { await saveSettings({ ...DEFAULT_SETTINGS, speed: { ...DEFAULT_SETTINGS.speed, preferred: 3 } }) })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Settings changed. Reopen this editor.')
    expect(within(dialog).getByLabelText('Speed')).toHaveValue(2.5)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    const reopened = await openPreferredSpeed()
    expect(within(reopened).getByLabelText('Speed')).toHaveValue(3)
    expect(within(reopened).getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it.each([0.5, 5])('saves hold speed %sx and restores focus to Edit', async speed => {
    render(<OptionsApp />)
    const holdInput = await openHoldSettings()
    expect(holdInput).toHaveAttribute('max', '5')
    fireEvent.change(holdInput, { target: { value: String(speed) } })
    fireEvent.blur(holdInput)
    expect((await getSettings()).holdSpeed.speed).toBe(2)
    await saveHoldSettings()
    await waitFor(async () => expect((await getSettings()).holdSpeed.speed).toBe(speed))
    expect(screen.getByRole('row', { name: 'Play / Pause hold speed' })).toHaveTextContent(`${speed}×`)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit Play / Pause hold speed' })).toHaveFocus())
  })

  it.each([61, 300])('persists a %i-second seek interval on modal Save', async seconds => {
    render(<OptionsApp />)
    await setSeekInterval(seconds)
    expect((await getSettings()).seek.seconds).toBe(seconds)
    expect(screen.getByRole('row', { name: `Forward / Rewind ${seconds} seconds` })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: `Edit Forward / Rewind ${seconds} seconds` }))
    const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
    expect(within(dialog).getByLabelText('Seconds')).toHaveValue(seconds)
  })

  it('persists language changes from the combobox', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')

    const localeCombobox = await screen.findByRole('combobox', { name: 'Language' })
    fireEvent.click(localeCombobox)
    fireEvent.click(await screen.findByText('繁中'))

    await waitFor(() => expect(screen.getByRole('combobox', { name: '語言' })).toHaveTextContent('繁中'))
  })

  it('saves the hold hint from its inline settings independently of the speed draft and restores it after reopening', async () => {
    const view = render(<OptionsApp />)
    const table = await openHoldControls()
    fireEvent.click(within(table).getByRole('switch', { name: 'Play / Pause hold speed: Show speed hint' }))
    await waitFor(async () => expect((await getSettings()).holdSpeed.showHint).toBe(false))
    const holdInput = await openHoldSettings()
    fireEvent.change(holdInput, { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).holdSpeed).toEqual({ ...DEFAULT_SETTINGS.holdSpeed, showHint: false })
    view.unmount()
    render(<OptionsApp />)
    expect(within(await openHoldControls()).getByRole('switch', { name: 'Play / Pause hold speed: Show speed hint' })).not.toBeChecked()
    const reopened = await openHoldSettings()
    expect(reopened).toHaveValue(2)
    fireEvent.change(reopened, { target: { value: '3' } })
    // A hint change in another view must survive saving this speed-only draft.
    await act(async () => { await saveSettings({ ...DEFAULT_SETTINGS, holdSpeed: { ...DEFAULT_SETTINGS.holdSpeed, showHint: true } }) })
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled()
    await saveHoldSettings()
    await waitFor(async () => expect((await getSettings()).holdSpeed).toEqual({ enabled: true, speed: 3, showHint: true }))
  })

  it('disables the inline hint with hold speed or its parent shortcut without clearing the hint preference', async () => {
    render(<OptionsApp />)
    const table = await openHoldControls()
    const hint = within(table).getByRole('switch', { name: 'Play / Pause hold speed: Show speed hint' })
    const enabled = within(table).getByRole('switch', { name: 'Play / Pause hold speed: Enabled' })
    fireEvent.click(enabled)
    expect(hint).toBeDisabled()
    expect(hint).toBeChecked()
    fireEvent.click(enabled)
    expect(hint).toBeEnabled()
    fireEvent.click(hint)
    await waitFor(async () => expect((await getSettings()).holdSpeed).toEqual({ enabled: true, speed: 2, showHint: false }))
    fireEvent.click(screen.getByRole('switch', { name: 'Play / Pause Enabled' }))
    expect(hint).toBeDisabled()
    expect(enabled).toBeDisabled()
    fireEvent.click(screen.getByRole('switch', { name: 'Play / Pause Enabled' }))
    await waitFor(() => expect(hint).toBeEnabled())
    expect(hint).not.toBeChecked()
  })

  it('persists explicit theme choices and restores the automatic system theme', async () => {
    const view = render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    const theme = await screen.findByRole('combobox', { name: 'Theme' })
    expect(theme).toHaveTextContent('Auto')
    expect(document.documentElement).not.toHaveClass('dark')
    expect((await getSettings()).theme).toBe('auto')
    fireEvent.click(screen.getByRole('switch', { name: 'Enable extension' }))
    await waitFor(async () => expect((await getSettings()).enabled).toBe(false))
    expect((await getSettings()).theme).toBe('auto')
    fireEvent.click(theme)
    fireEvent.click(await screen.findByRole('option', { name: 'Light' }))
    await waitFor(async () => expect((await getSettings()).theme).toBe('light'))
    fireEvent.click(theme)
    fireEvent.click(await screen.findByRole('option', { name: 'Dark' }))

    await waitFor(async () => {
      expect((await getSettings()).theme).toBe('dark')
      expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveTextContent('Dark')
      expect(document.documentElement).toHaveClass('dark')
    })
    view.unmount()
    const restored = render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    expect(await screen.findByRole('combobox', { name: 'Theme' })).toHaveTextContent('Dark')
    expect(document.documentElement).toHaveClass('dark')
    fireEvent.click(screen.getByRole('combobox', { name: 'Theme' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Auto' }))
    await waitFor(async () => {
      expect((await getSettings()).theme).toBe('auto')
      expect(screen.getByRole('combobox', { name: 'Theme' })).toHaveTextContent('Auto')
      expect(document.documentElement).not.toHaveClass('dark')
    })
    restored.unmount()
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    expect(await screen.findByRole('combobox', { name: 'Theme' })).toHaveTextContent('Auto')
    expect(document.documentElement).not.toHaveClass('dark')
  })

  it.each([
    ['zh-TW', 'zh-TW', '一般設定', '語言', '自動'],
    ['es-MX', 'es', 'Configuración general', 'Idioma', 'Automático'],
    ['pt-BR', 'pt-BR', 'Configurações gerais', 'Idioma', 'Automático'],
    ['fr-CA', 'fr', 'Paramètres généraux', 'Langue', 'Automatique'],
    ['de-CH', 'de', 'Allgemeine Einstellungen', 'Sprache', 'Automatisch'],
    ['id-ID', 'id', 'Pengaturan umum', 'Bahasa', 'Otomatis'],
  ])('uses the detected %s browser language when no settings exist yet', async (browserLanguage, locale, general, language, automatic) => {
    vi.mocked(chrome.i18n.getUILanguage).mockReturnValue(browserLanguage)
    render(<OptionsApp />)
    await selectShortcutCategory(general)

    expect(await screen.findByRole('combobox', { name: language })).toHaveTextContent(automatic)
    expect(document.documentElement).toHaveAttribute('lang', locale)
  })

  it('persists a manually chosen locale and searches settings in both new languages', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('General settings')
    fireEvent.click(await screen.findByRole('combobox', { name: 'Language' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Português (BR)' }))
    await waitFor(async () => {
      expect((await getSettings()).locale).toBe('pt-BR')
      expect(document.documentElement).toHaveAttribute('lang', 'pt-BR')
    })

    const search = screen.getByRole('searchbox')
    for (const query of [
      'configuracion general', 'configuracoes gerais', 'parametres generaux',
      'allgemeine einstellungen', 'pengaturan umum',
    ]) {
      fireEvent.change(search, { target: { value: query } })
      expect(screen.getByRole('switch', { name: 'Ativar extensão' })).toBeVisible()
    }
  })

  it('syncs external settings changes while open', async () => {
    render(<OptionsApp />)

    await selectShortcutCategory('General settings')
    expect(await screen.findByRole('combobox', { name: 'Language' })).toHaveTextContent('Auto')

    await selectSpeedSettings()
    await act(async () => {
      await saveSettings({
        ...DEFAULT_SETTINGS,
        enabled: false,
        locale: 'zh-TW',
        speed: {
          ...DEFAULT_SETTINGS.speed,
          step: 0.5,
        },
        seek: {
          seconds: 20,
        },
      })
    })

    await waitFor(() => {
      expect(screen.getByLabelText('倍速調整幅度')).toHaveValue(0.5)
    })
    expect(screen.getByRole('group', { name: '範圍與調整幅度' })).toBeVisible()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await selectShortcutCategory('一般設定')
    expect(screen.getByRole('combobox', { name: '語言' })).toHaveTextContent('繁中')
    expect(screen.getByRole('switch', { name: '啟用擴充功能' })).not.toBeChecked()
    await selectShortcutCategory('進度與跳轉')
    expect(screen.getByRole('row', { name: '前進／後退 20 秒' })).toBeVisible()
  })

  it('finds restore defaults across languages and persists all defaults after confirmation', async () => {
    const custom: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    custom.enabled = false
    custom.locale = 'zh-TW'
    custom.theme = 'dark'
    custom.uiStyle = 'markdown'
    custom.speed = { min: 0.5, max: 4, step: 0.5, preferred: 2.5 }
    custom.seek.seconds = 20
    custom.holdSpeed.speed = 3
    custom.subtitleNavigation.enabled = true
    custom.secondarySubtitlesEnabled = true
    custom.secondarySubtitleLanguage = 'tr'
    custom.secondarySubtitleAppearance = { position: 'below', sizePercent: 55, backgroundOpacityPercent: 60 }
    custom.bindings.toggleSecondarySubtitles = { enabled: false, key: null }
    custom.bindings.cycleSubtitleBackground = { enabled: false, key: null }
    custom.subtitleBackground = 45
    custom.subtitleBackgroundCycle = [0, 45]
    custom.subtitleFavorites = [{ language: 'ja' }]
    custom.audioFavorites = [{ language: 'en', audioDescription: false }]
    custom.hiddenFeatures = ['group:preferredSpeed']
    custom.autoSkip = { intro: true, recap: true }
    custom.autoNextEpisode = true
    custom.hidePauseOverlay = true
    custom.preferredSpeedShortcuts = [{ id: 'preferred-speed:custom', speed: 3 }]
    custom.bindings['preferred-speed:custom'] = { enabled: false, key: null }
    custom.bindings.mute.enabled = false
    const saved = await saveSettings(custom)
    render(<OptionsApp />)
    const search = await screen.findByRole('searchbox')
    fireEvent.change(search, { target: { value: 'Restore defaults' } })
    fireEvent.click(await screen.findByRole('button', { name: '還原預設值' }))
    let dialog = await screen.findByRole('dialog', { name: '確定還原所有預設值？' })
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await getSettings()).toEqual(saved)
    fireEvent.change(search, { target: { value: '' } })
    await selectShortcutCategory('備份與還原')
    fireEvent.click(screen.getByRole('button', { name: '還原預設值' }))
    dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: '還原預設值' }))

    expect(await screen.findByText(getCopy('en').resetDefaultsSuccess)).toBeVisible()
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
    expect(document.documentElement).toHaveAttribute('data-ui-style', DEFAULT_SETTINGS.uiStyle)
    expect(screen.getByRole('switch', { name: 'Enable extension' })).toBeChecked()
    await selectShortcutCategory('Subtitles')
    const dual = within(screen.getByRole('group', { name: 'Dual subtitles' }))
    expect(dual.getByRole('switch', { name: 'Dual subtitles Enabled' })).not.toBeChecked()
    expect(dual.getByRole('switch', { name: 'Dual subtitle shortcut Enabled' })).toBeChecked()
    expect(dual.getByRole('row', { name: 'Secondary subtitle' })).toHaveTextContent('Off')
    expect(dual.getByRole('row', { name: 'Dual subtitle shortcut' })).toHaveTextContent(/Shift.*B/)
    expect(chrome.permissions.request).not.toHaveBeenCalled()
    await selectShortcutCategory('Playback speed')
    expect(screen.getByLabelText('Highest speed')).toHaveValue(DEFAULT_SETTINGS.speed.max)
    expect(screen.getByLabelText(getCopy('en').step)).toHaveValue(DEFAULT_SETTINGS.speed.step)
    await selectShortcutCategory('Seeking and navigation')
    expect(screen.getByRole('row', { name: 'Forward / Rewind 10 seconds' })).toBeVisible()
  })

  it('imports a complete backup and synchronizes all form drafts', async () => {
    render(<OptionsApp />)
    await selectShortcutCategory('Backup and restore')
    const importedSettings = {
      ...DEFAULT_SETTINGS,
      enabled: false,
      locale: 'zh-TW' as const,
      theme: 'dark' as const,
      speed: {
        min: 0.5,
        max: 4,
        step: 0.5,
        preferred: 2.5,
      },
      holdSpeed: { enabled: true, speed: 3, showHint: false },
      seek: { seconds: 20 },
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        mute: { ...DEFAULT_SETTINGS.bindings.mute, enabled: false },
      },
    }
    const backup = createSettingsBackup(importedSettings, {
      extensionVersion: '0.5.1',
      exportedAt: new Date('2026-08-12T03:04:05.000Z'),
    })
    const input = await screen.findByLabelText('Import settings')

    fireEvent.change(input, {
      target: {
        files: [new File([serializeSettingsBackup(backup)], 'settings.json')],
      },
    })
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace settings' }))

    expect(await screen.findByText('設定已成功匯入。')).toHaveAttribute('role', 'status')
    await selectShortcutCategory('一般設定')
    expect(screen.getByRole('combobox', { name: '語言' })).toHaveTextContent('繁中')
    expect(screen.getByRole('combobox', { name: '主題' })).toHaveTextContent('深色')
    expect(screen.getByRole('switch', { name: '啟用擴充功能' })).toHaveAttribute(
      'aria-checked',
      'false'
    )
    await selectShortcutCategory('播放速度')
    expect(screen.getByRole('button', { name: '編輯 套用常用倍速' }).closest('tr')).toHaveTextContent('2.5×')
    expect(screen.getByLabelText('最低倍速')).toHaveValue(0.5)
    expect(screen.getByLabelText('最高倍速')).toHaveValue(4)
    expect(screen.getByLabelText('倍速調整幅度')).toHaveValue(0.5)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await selectShortcutCategory('進度與跳轉')
    expect(screen.getByRole('row', { name: '前進／後退 20 秒' })).toBeVisible()
    await selectShortcutCategory('播放')
    expect(screen.getByRole('row', { name: '長按播放 / 暫停鍵倍速' })).toHaveTextContent('3×')
    await selectShortcutCategory('音量與音軌')
    expect(screen.getByRole('switch', { name: '靜音 啟用' })).toHaveAttribute(
      'aria-checked',
      'false'
    )
  })

  it('allows speed number inputs to be cleared before entering a new value', async () => {
    render(<OptionsApp />)
    await selectSpeedSettings()

    const maxInput = await screen.findByLabelText('Highest speed')

    fireEvent.change(maxInput, { target: { value: '' } })
    expect(maxInput).toHaveValue(null)

    expect(maxInput).toHaveAttribute('max', '5')
    fireEvent.change(maxInput, { target: { value: '5' } })
    expect(maxInput).toHaveValue(5)

    fireEvent.blur(maxInput)

    await waitFor(async () => {
      expect(maxInput).toHaveValue(5)
      expect((await getSettings()).speed.max).toBe(5)
    })
  })

  it('restores the saved speed value when an empty number input loses focus', async () => {
    render(<OptionsApp />)
    await selectSpeedSettings()

    const maxInput = await screen.findByLabelText('Highest speed')

    fireEvent.change(maxInput, { target: { value: '' } })
    expect(maxInput).toHaveValue(null)

    fireEvent.blur(maxInput)

    await waitFor(() => expect(maxInput).toHaveValue(3))
  })

  it.each([
    { field: 'min', label: 'Lowest speed', saved: 0.25, draft: 0.5 },
    { field: 'max', label: 'Highest speed', saved: 3, draft: 4 },
    { field: 'step', label: 'Speed adjustment amount', saved: 0.25, draft: 0.5 },
  ] as const)('discards $field speed edits with Escape and still saves the next blur', async ({ field, label, saved, draft }) => {
    render(<OptionsApp />)
    await selectSpeedSettings()
    const input = screen.getByRole('spinbutton', { name: label })

    act(() => input.focus())
    fireEvent.change(input, { target: { value: String(draft) } })
    fireEvent.keyDown(input, { key: 'Escape', code: 'Escape' })

    expect(input).not.toHaveFocus()
    await waitFor(async () => {
      expect(input).toHaveValue(saved)
      expect((await getSettings()).speed[field]).toBe(saved)
    })

    act(() => input.focus())
    fireEvent.change(input, { target: { value: String(draft) } })
    fireEvent.blur(input)
    await waitFor(async () => expect((await getSettings()).speed[field]).toBe(draft))
  })

  it('resets all shortcut bindings without resetting global or speed settings', async () => {
    const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    settings.speed.step = 0.35
    settings.holdSpeed.speed = 2.5
    settings.seek.seconds = 15
    settings.subtitleNavigation.enabled = true
    settings.subtitleNavigation.bindings.previous.key = { ...DEFAULT_SETTINGS.bindings.mute.key, code: 'KeyZ', key: 'z' }
    settings.subtitleFavorites = [{ language: 'ja' }]
    settings.audioFavorites = [{ language: 'ja', audioDescription: false }]
    settings.seekShortcuts = [{ id: 'seek:custom', kind: 'percentage', value: 37 }]
    settings.preferredSpeedShortcuts = [{ id: 'preferred-speed:custom', speed: 2.75 }]
    settings.subtitleSizeCycle = [175, 100]
    settings.subtitleBackgroundCycle = [80, 0]
    settings.subtitleSizeShortcuts = [{ id: 'subtitle-size:custom', kind: 'fixed', sizes: [150] }]
    for (const id of ['seek:custom', 'preferred-speed:custom', 'subtitle-size:custom'] as const) settings.bindings[id] = { enabled: true, key: null }
    await saveSettings(settings)
    render(<OptionsApp />)
    const holdTable = await openHoldControls()
    const globalSwitch = screen.getByRole('switch', { name: 'Enable extension' })
    const playPauseSwitch = screen.getByRole('switch', { name: 'Play / Pause Enabled' })
    fireEvent.click(globalSwitch)
    fireEvent.click(playPauseSwitch)
    await waitFor(() => {
      expect(within(holdTable).getByRole('switch', { name: 'Play / Pause hold speed: Enabled' })).toBeDisabled()
      expect(within(holdTable).getByRole('button', { name: 'Edit Play / Pause hold speed' })).toBeDisabled()
    })
    const beforeReset = await getSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Reset general shortcuts' }))
    const confirmation = await screen.findByRole('dialog', { name: 'Reset general shortcuts' })
    expect(await getSettings()).toEqual(beforeReset)
    fireEvent.click(within(confirmation).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Reset general shortcuts' })).not.toBeInTheDocument())
    expect(await getSettings()).toEqual(beforeReset)
    fireEvent.click(screen.getByRole('button', { name: 'Reset general shortcuts' }))
    await confirmReset()
    await waitFor(async () => {
      expect(playPauseSwitch).toBeChecked()
      expect(within(holdTable).getByRole('switch', { name: 'Play / Pause hold speed: Enabled' })).toBeEnabled()
      expect(within(holdTable).getByRole('button', { name: 'Edit Play / Pause hold speed' })).toBeEnabled()
      expect(globalSwitch).not.toBeChecked()
      expect(holdTable).toHaveTextContent('2.5×')
      expect((await getSettings()).speed.step).toBe(0.35)
      expect(await getSettings()).toEqual({
        ...beforeReset,
        bindings: DEFAULT_SETTINGS.bindings,
        seekShortcuts: [], preferredSpeedShortcuts: [], subtitleSizeShortcuts: [],
        subtitleSizeCycle: DEFAULT_SETTINGS.subtitleSizeCycle,
        subtitleBackgroundCycle: DEFAULT_SETTINGS.subtitleBackgroundCycle,
      })
    })
    await selectShortcutCategory('Seeking and navigation')
    expect(screen.getByRole('row', { name: 'Forward / Rewind 15 seconds' })).toBeVisible()
  })

  it('resets the speed range, preferred shortcut, seek pair, and hold speed independently', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, speed: { min: 0.5, max: 4, step: 0.5, preferred: 2.5 }, holdSpeed: { ...DEFAULT_SETTINGS.holdSpeed, speed: 3 }, seek: { seconds: 20 } })
    render(<OptionsApp />)
    await selectSpeedSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Reset range and step' }))
    await confirmReset()
    await waitFor(async () => expect((await getSettings()).speed).toEqual({ ...DEFAULT_SETTINGS.speed, preferred: 2.5 }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Edit Set preferred speed' }).closest('tr')).toHaveTextContent('2.5×')
    fireEvent.click(screen.getByRole('button', { name: 'Reset Set preferred speed' }))
    await confirmReset()
    await waitFor(async () => expect((await getSettings()).speed.preferred).toBe(1.5))
    expect((await getSettings()).holdSpeed.speed).toBe(3)
    await selectShortcutCategory('Seeking and navigation')
    expect(screen.getByRole('row', { name: 'Forward / Rewind 20 seconds' })).toBeVisible()
    const beforeSeekReset = await getSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Reset seek interval' }))
    await confirmReset()
    await waitFor(() => expect(screen.getByRole('row', { name: 'Forward / Rewind 10 seconds' })).toBeVisible())
    expect(await getSettings()).toEqual({ ...beforeSeekReset, seek: DEFAULT_SETTINGS.seek })
    const hold = await openHoldControls()
    expect(hold).toHaveTextContent('3×')
    const beforeHoldReset = await getSettings()
    fireEvent.click(screen.getByRole('button', { name: 'Reset Play / Pause hold speed' }))
    await confirmReset()
    await waitFor(() => expect(hold).toHaveTextContent('2×'))
    expect(await getSettings()).toEqual({ ...beforeHoldReset, holdSpeed: DEFAULT_SETTINGS.holdSpeed })
  })

  it.each([
    ...['MediaTrackNext', 'MediaTrackPrevious', 'MediaPlayPause', 'MediaStop',
      'AudioVolumeUp', 'AudioVolumeDown', 'AudioVolumeMute', 'BrowserBack', 'BrowserForward'].map(key => [key, key]),
    ['MediaNextTrack', 'MediaTrackNext'], ['MediaPreviousTrack', 'MediaTrackPrevious'],
    ['VolumeUp', 'AudioVolumeUp'], ['VolumeDown', 'AudioVolumeDown'], ['VolumeMute', 'AudioVolumeMute'],
  ])('records and persists %s when the browser supplies no physical code', async (key, code) => {
    render(<OptionsApp />)
    await selectShortcutCategory('Playback')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Next episode' }))
    const dialog = screen.getByRole('dialog', { name: 'Record shortcut' })
    const recordingArea = within(dialog).getByRole('group', { name: 'Record shortcut' })
    const pressed = createEvent.keyDown(recordingArea, { code: '', key })
    fireEvent(recordingArea, pressed)
    expect(pressed.defaultPrevented).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings.nextEpisode.key).toEqual({
      code, key, ctrl: false, alt: false, shift: false, meta: false,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Next episode' }))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' })).toBeEnabled()
  })

  it('keeps focus in the recording area while capturing a shortcut', async () => {
    render(<OptionsApp />)

    const edit = await screen.findByRole('button', { name: 'Edit Play / Pause' })
    fireEvent.click(edit)

    const dialog = screen.getByRole('dialog')
    const recordingArea = within(dialog).getByRole('group', { name: 'Record shortcut' })
    expect(recordingArea).toHaveFocus()

    fireEvent.keyDown(recordingArea, { code: 'KeyQ', key: 'q' })

    expect(within(dialog).getByTitle('Q')).toBeInTheDocument()
    expect(recordingArea).toHaveFocus()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect((await getSettings()).bindings.playPause).toEqual(DEFAULT_SETTINGS.bindings.playPause)
  })

  it('restores the recorder draft to the saved shortcut before saving', async () => {
    await saveSettings({
      ...DEFAULT_SETTINGS,
      bindings: {
        ...DEFAULT_SETTINGS.bindings,
        playPause: {
          enabled: true,
          key: { code: 'KeyJ', key: 'j', ctrl: false, alt: false, shift: false, meta: false },
        },
      },
    })

    render(<OptionsApp />)

    const edit = await screen.findByRole('button', { name: 'Edit Play / Pause' })
    expect(within(edit.closest('tr')!).getByTitle('J')).toBeInTheDocument()

    fireEvent.click(edit)

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByTitle('J')).toBeInTheDocument()

    fireEvent.keyDown(dialog, { code: 'KeyQ', key: 'q' })

    expect(within(dialog).getByTitle('Q')).toBeInTheDocument()

    fireEvent.click(
      within(dialog).getByRole('button', {
        name: 'Undo edits',
      })
    )

    expect(within(dialog).getByTitle('J')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(within(edit.closest('tr')!).getByTitle('J')).toBeInTheDocument()
    })
  })
})
