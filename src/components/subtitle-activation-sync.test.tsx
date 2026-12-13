import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { OptionsApp } from '@/options/options-app'
import { PopupApp } from '@/popup/popup-app'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { getSettings, saveSettings } from '@/shared/storage'

describe('shared subtitle activation', () => {
  afterEach(() => vi.restoreAllMocks())

  it('syncs the collapsed dual subtitle switches in both directions without touching Shift+B', async () => {
    const settings = { ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja',
      secondarySubtitleAppearance: { position: 'below' as const, sizePercent: 55, backgroundOpacityPercent: 60 } }
    await saveSettings(settings)
    const options = within(render(<OptionsApp />).container)
    fireEvent.click(await options.findByRole('button', { name: 'Subtitles' }))
    const disclosure = await options.findByRole('button', { name: 'Dual subtitles' })
    const shortcut = options.getByRole('switch', { name: 'Dual subtitle shortcut Enabled' })
    const display = options.getByRole('switch', { name: 'Dual subtitles Enabled' })
    expect(shortcut).toBeChecked()
    fireEvent.click(disclosure)
    expect(display).toBeVisible()
    expect(display).not.toBeChecked()

    const popup = within(render(<PopupApp />).container)
    fireEvent.click(await popup.findByRole('combobox', { name: 'Shortcuts and settings' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Subtitles' }))
    const popupDisplay = await popup.findByRole('switch', { name: 'Dual subtitles' })
    fireEvent.click(display)
    await waitFor(() => expect(popupDisplay).toBeChecked())
    expect(display).toBeChecked()
    expect(disclosure).toHaveAttribute('aria-expanded', 'false')
    expect(await getSettings()).toEqual({ ...settings, secondarySubtitlesEnabled: true })

    fireEvent.click(popupDisplay)
    await waitFor(() => expect(display).not.toBeChecked())
    expect(await getSettings()).toEqual(settings)
    expect(chrome.permissions.request).toHaveBeenCalledOnce()
    fireEvent.click(disclosure)
    fireEvent.click(shortcut)
    await waitFor(async () => expect((await getSettings()).bindings.toggleSecondarySubtitles.enabled).toBe(false))
    expect(display).not.toBeChecked()
    expect(popupDisplay).not.toBeChecked()
  })

  it('keeps the Options display switch off after denied access and allows a retry', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' })
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.resolve(false))
    const options = within(render(<OptionsApp />).container)
    fireEvent.click(await options.findByRole('button', { name: 'Subtitles' }))
    const display = await options.findByRole('switch', { name: 'Dual subtitles Enabled' })
    fireEvent.click(display)
    const message = await options.findByText(/Allow Netflix subtitle website access to display/)
    expect(display).toHaveAccessibleDescription(message.textContent!)
    expect(display).not.toBeChecked()
    expect((await getSettings()).secondarySubtitlesEnabled).toBe(false)
    fireEvent.click(display)
    await waitFor(() => expect(display).toBeChecked())
    expect(message).not.toBeInTheDocument()
    expect((await getSettings()).secondarySubtitleLanguage).toBe('ja')
  })

  it('clears the permission notice in the popup when Options resets dual subtitles', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'tr' })
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => Promise.resolve(false))
    const options = within(render(<OptionsApp />).container)
    fireEvent.click(await options.findByRole('button', { name: 'Subtitles' }))
    const popup = within(render(<PopupApp />).container)
    fireEvent.click(await popup.findByRole('combobox', { name: 'Shortcuts and settings' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Subtitles' }))
    const display = await popup.findByRole('switch', { name: 'Dual subtitles' })
    fireEvent.click(display)
    const message = await popup.findByText(/Allow Netflix subtitle website access to display/)
    fireEvent.click(options.getByRole('button', { name: 'Reset general shortcuts' }))
    const dialog = await screen.findByRole('dialog', { name: 'Reset general shortcuts' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(message).not.toBeInTheDocument())
    expect(display).not.toBeChecked()
    expect(display).toHaveAttribute('aria-haspopup', 'dialog')
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
    expect(chrome.permissions.request).toHaveBeenCalledOnce()
  })

  it('reflects navigation changes in the popup independently of the dual subtitle switch', async () => {
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja' })
    const options = render(<OptionsApp />)
    fireEvent.click(await within(options.container).findByRole('button', { name: 'Subtitles' }))
    const popup = render(<PopupApp />)
    const name = 'Enable subtitle navigation shortcuts'
    const optionsToggle = await within(options.container).findByRole('switch', { name })
    fireEvent.click(await within(popup.container).findByRole('combobox', { name: 'Shortcuts and settings' }))
    fireEvent.click(await screen.findByRole('option', { name: 'Subtitles' }))
    const reference = await within(popup.container).findByRole('region', { name: 'Sentence jumps and replay' })
    expect(within(popup.container).queryByRole('switch', { name })).not.toBeInTheDocument()
    const dualSubtitles = within(popup.container).getByRole('switch', { name: 'Dual subtitles' })
    expect(dualSubtitles).not.toBeChecked()
    expect(within(reference).getAllByText('Disabled')).toHaveLength(2)
    fireEvent.click(optionsToggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(true))
    expect(optionsToggle).toHaveAttribute('aria-checked', 'true')
    await waitFor(() => expect(within(reference).getAllByText('Disabled')).toHaveLength(1))
    expect(dualSubtitles).not.toBeChecked()
    expect(within(reference).getByText('Previous subtitle')).toBeVisible()
    fireEvent.click(optionsToggle)
    await waitFor(async () => expect((await getSettings()).subtitleNavigation.enabled).toBe(false))
    expect(chrome.permissions.request).toHaveBeenCalledTimes(1)
  })

  it('cancels pending Options activation when the popup turns the extension off', async () => {
    let approve!: (granted: boolean) => void
    vi.mocked(chrome.permissions.request).mockImplementationOnce(() => new Promise<boolean>(resolve => { approve = resolve }) as never)
    const options = render(<OptionsApp />)
    fireEvent.click(await within(options.container).findByRole('button', { name: 'Subtitles' }))
    const popup = render(<PopupApp />)
    const optionsToggle = await within(options.container).findByRole('switch', { name: 'Enable subtitle navigation shortcuts' })
    const globalToggle = await within(popup.container).findByRole('switch', { name: 'Enable extension' })
    fireEvent.click(optionsToggle)
    expect(optionsToggle).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(globalToggle)
    await waitFor(async () => expect((await getSettings()).enabled).toBe(false))
    fireEvent.click(globalToggle)
    await waitFor(async () => expect((await getSettings()).enabled).toBe(true))
    await act(async () => { approve(true) })
    expect((await getSettings()).subtitleNavigation.enabled).toBe(false)
    expect(optionsToggle).not.toBeChecked()
    expect(optionsToggle).toHaveAttribute('aria-busy', 'false')
  })
})
