import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, vi } from 'vitest'
import { subtitleNavigationAnnouncement } from '@/shared/feature-announcements'

export const recordEligibleUpgrade = () => subtitleNavigationAnnouncement.recordInstall(
  { reason: 'update', previousVersion: '0.6.2' } as chrome.runtime.InstalledDetails, '0.6.3',
)

export function focusAsKeyboard(element: HTMLElement) {
  const matches = element.matches.bind(element)
  vi.spyOn(element, 'matches').mockImplementation(selector =>
    selector === ':focus-visible' ? true : matches(selector),
  )
  act(() => element.focus())
}

export async function selectShortcutCategory(name: string) {
  const category = ['Subtitle language and appearance', 'Sentence jumps and replay'].includes(name) ? 'Subtitles'
    : ['字幕語言與外觀', '逐句跳轉與重播'].includes(name) ? '字幕' : name
  fireEvent.click(await screen.findByRole('button', { name: category }))
}

export async function confirmReset() {
  const dialog = await screen.findByRole('dialog', { name: /^Reset / })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Reset' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: /^Reset / })).not.toBeInTheDocument())
}

export async function setSeekInterval(value: number) {
  await selectShortcutCategory('Seeking and navigation')
  const relative = await screen.findByRole('group', { name: 'Forward / Rewind' })
  fireEvent.click(within(relative).getByRole('button', { name: /^Edit Forward \/ Rewind/ }))
  const dialog = await screen.findByRole('dialog', { name: 'Record shortcut' })
  fireEvent.change(within(dialog).getByLabelText('Seconds'), { target: { value: String(value) } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

export async function selectSpeedSettings() {
  await selectShortcutCategory('Playback speed')
  return screen.findByRole('group', { name: 'Range and step' })
}

export async function openHoldControls() {
  await selectShortcutCategory('Playback')
  const toggle = screen.queryByRole('button', { name: 'Play / Pause' })
  if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle)
  return screen.findByRole('row', { name: 'Play / Pause hold speed' })
}

export async function openHoldSettings() {
  await openHoldControls()
  fireEvent.click(screen.getByRole('button', { name: 'Edit Play / Pause hold speed' }))
  return within(await screen.findByRole('dialog', { name: 'Play / Pause hold speed' })).getByLabelText('Hold speed')
}

export async function saveHoldSettings() {
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
}

export async function openPreferredSpeed() {
  await selectShortcutCategory('Playback speed')
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Set preferred speed' }))
  return screen.findByRole('dialog', { name: 'Preferred speed' })
}
