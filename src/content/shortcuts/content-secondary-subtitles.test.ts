import { describe, expect, it, vi } from 'vitest'

import { NETFLIX_CAPTION_ACCESS_MESSAGE } from '@/shared/netflix-caption-permissions'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { getSettings, saveSettings } from '@/shared/storage'
import { setupContentIndexTests } from './content-script.test-support'

const pressShortcut = (repeat = false) => {
  const event = new KeyboardEvent('keydown', {
    code: 'KeyV', key: 'V', shiftKey: true, repeat, bubbles: true, cancelable: true,
  })
  window.dispatchEvent(event)
  return event.defaultPrevented
}

describe('dual subtitles playback shortcut', () => {
  setupContentIndexTests()

  it('toggles the saved language once per press and ignores auto-repeat', async () => {
    vi.mocked(chrome.runtime.sendMessage).mockImplementation(message =>
      Promise.resolve((message as { type?: string }).type === NETFLIX_CAPTION_ACCESS_MESSAGE ? true : undefined))
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'zh-Hant' })
    document.body.append(document.createElement('video'))

    expect(pressShortcut()).toBe(true)
    expect(pressShortcut(true)).toBe(true)
    await vi.waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'zh-Hant', secondarySubtitlesEnabled: true,
    }))
    expect(vi.mocked(chrome.runtime.sendMessage).mock.calls
      .filter(([message]) => (message as { type?: string }).type === NETFLIX_CAPTION_ACCESS_MESSAGE)).toHaveLength(1)

    expect(pressShortcut()).toBe(true)
    await vi.waitFor(async () => expect(await getSettings()).toMatchObject({
      secondarySubtitleLanguage: 'zh-Hant', secondarySubtitlesEnabled: false,
    }))
  })

  it('shows permission feedback and leaves dual subtitles off when access is missing', async () => {
    vi.mocked(chrome.runtime.sendMessage).mockImplementation(() => Promise.resolve(false))
    await saveSettings({ ...DEFAULT_SETTINGS, locale: 'en', secondarySubtitleLanguage: 'zh-Hant' })
    document.body.append(document.createElement('video'))

    expect(pressShortcut()).toBe(true)
    await vi.waitFor(() => expect(document.body.textContent).toContain('Allow Netflix subtitle website access'))
    expect((await getSettings()).secondarySubtitlesEnabled).toBe(false)
  })
})
