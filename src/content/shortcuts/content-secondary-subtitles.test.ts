import { afterEach, describe, expect, it, vi } from 'vitest'

import { applySubtitleBackground } from '@/content/subtitle-background'
import { NETFLIX_CAPTION_ACCESS_MESSAGE } from '@/shared/netflix-caption-permissions'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import { getSettings, saveSettings, SETTINGS_STORAGE_KEY } from '@/shared/storage'
import { setupContentIndexTests } from './content-script.test-support'

const pressShortcut = (repeat = false, target: Window = window, key = 'B') => {
  const event = new KeyboardEvent('keydown', {
    code: 'Key' + key, key, shiftKey: true, repeat, bubbles: true, cancelable: true,
  })
  target.dispatchEvent(event)
  return event.defaultPrevented
}

describe('dual subtitles playback shortcut', () => {
  setupContentIndexTests()
  afterEach(() => applySubtitleBackground(document, 'none'))

  it('prompts for a language on Shift+B by default without enabling dual subtitles', async () => {
    document.body.append(document.createElement('video'))
    expect(pressShortcut()).toBe(true)
    await vi.waitFor(() => expect(document.body.textContent).toContain('Choose a language'))
    expect((await getSettings()).secondarySubtitlesEnabled).toBe(false)
    expect(vi.mocked(chrome.runtime.sendMessage).mock.calls
      .filter(([message]) => (message as { type?: string }).type === NETFLIX_CAPTION_ACCESS_MESSAGE)).toHaveLength(0)
  })

  it('leaves Shift+B alone when manually disabled even with a saved secondary language', async () => {
    document.body.append(document.createElement('video'))
    const settings = structuredClone(DEFAULT_SETTINGS)
    settings.bindings.toggleSecondarySubtitles.enabled = false
    await saveSettings({ ...settings, secondarySubtitleLanguage: 'ja' })
    expect(pressShortcut()).toBe(false)
    expect(await getSettings()).toMatchObject({
      secondarySubtitlesEnabled: false, secondarySubtitleLanguage: 'ja',
      bindings: { toggleSecondarySubtitles: { enabled: false, key: { code: 'KeyB', shift: true } } },
    })
  })

  it('routes Shift+V to background and Shift+B to dual subtitles on an existing preview installation', async () => {
    document.body.append(document.createElement('video'))
    const previous = structuredClone(DEFAULT_SETTINGS)
    previous.bindings.toggleSecondarySubtitles.enabled = false
    previous.version = 36
    previous.bindings.cycleSubtitleBackground.enabled = false
    previous.secondarySubtitleLanguage = 'ja'
    previous.secondarySubtitlesEnabled = true
    previous.bindings.cycleSubtitleBackground.key = { ...previous.bindings.cycleSubtitleBackground.key, code: 'KeyB', key: 'B' }
    previous.bindings.toggleSecondarySubtitles.key = { ...previous.bindings.toggleSecondarySubtitles.key, code: 'KeyV', key: 'V' }
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: previous })
    expect(pressShortcut(false, window, 'V')).toBe(true)
    await vi.waitFor(async () => expect((await getSettings()).subtitleBackground).toBe('translucent'))
    expect((await getSettings()).secondarySubtitlesEnabled).toBe(true)
    expect(pressShortcut()).toBe(true)
    await vi.waitFor(async () => expect((await getSettings()).secondarySubtitlesEnabled).toBe(false))
    expect((await getSettings()).subtitleBackground).toBe('translucent')
  })

  it('changes only the primary background on Shift+V while dual subtitles are active', async () => {
    document.body.append(document.createElement('video'))
    const appearance = { position: 'below' as const, sizePercent: 110, backgroundOpacityPercent: 55 }
    await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'ja', secondarySubtitlesEnabled: true,
      secondarySubtitleAppearance: appearance })
    expect(pressShortcut(false, window, 'V')).toBe(true)
    await vi.waitFor(async () => expect(await getSettings()).toMatchObject({
      subtitleBackground: 'translucent', secondarySubtitlesEnabled: true, secondarySubtitleAppearance: appearance,
    }))
    for (const key of ['S', 'O']) {
      expect(pressShortcut(false, window, key)).toBe(false)
      expect(pressShortcut(true, window, key)).toBe(false)
    }
    expect((await getSettings()).secondarySubtitleAppearance).toEqual(appearance)
  })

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

  it('moves the visible cue into and out of PiP and handles Shift+B in the floating window', async () => {
    const tracks = { watchId: '123', sessionId: 'session', languages: ['en'], primaryLanguage: 'ja',
      primaryEnabled: true, resolvedLanguage: 'en', resolvedTrackKey: '123:session:en' }
    const caption = { key: tracks.resolvedTrackKey, watchId: '123', url: 'https://a.nflxvideo.net/track.vtt', currentMs: 1500 }
    const download = vi.fn(() => ({ text: 'WEBVTT\n\n00:01.000 --> 00:02.000\nSecond line' }))
    vi.mocked(chrome.runtime.sendMessage).mockImplementation((message: unknown, callback) => {
      const { type } = message as { type: string }
      if (type === NETFLIX_CAPTION_ACCESS_MESSAGE) return Promise.resolve(true) as never
      if (type === 'FETCH_NETFLIX_CAPTION') return Promise.resolve(download()) as never
      const result = { sessionId: tracks.sessionId, secondarySubtitleTracks: tracks, captionMetadata: caption, subtitlesEnabled: true }
      if (typeof callback === 'function') callback({ success: true, result })
      return Promise.resolve({ success: true, result }) as never
    })
    document.body.innerHTML = '<div class="watch-video"><video></video></div><iframe></iframe>'
    const video = document.querySelector('video')!
    video.currentTime = 1.5
    video.getBoundingClientRect = () => new DOMRect(0, 0, 800, 450)
    const pip = document.querySelector('iframe')!.contentWindow!
    Object.defineProperty(pip, 'close', { configurable: true, value: vi.fn() })
    Object.defineProperty(window, 'documentPictureInPicture', {
      configurable: true, value: { requestWindow: vi.fn().mockResolvedValue(pip) },
    })
    const cue = (doc: Document) => doc.getElementById('shortcut-override-secondary-subtitles')?.textContent
    try {
      await saveSettings({ ...DEFAULT_SETTINGS, secondarySubtitleLanguage: 'en', secondarySubtitlesEnabled: true })
      await vi.waitFor(() => expect(cue(document)).toBe('Second line'))
      const active = await getSettings()
      await saveSettings({ ...active, bindings: { ...active.bindings, toggleSecondarySubtitles: {
        ...active.bindings.toggleSecondarySubtitles, enabled: false,
      } } })
      expect(pressShortcut()).toBe(false)
      expect(cue(document)).toBe('Second line')
      expect((await getSettings()).secondarySubtitlesEnabled).toBe(true)
      await saveSettings(active)
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', cancelable: true }))
      await vi.waitFor(() => expect(cue(pip.document)).toBe('Second line'))
      expect(cue(document)).toBeUndefined()
      expect(download).toHaveBeenCalledOnce()
      expect(pressShortcut(false, pip)).toBe(true)
      await vi.waitFor(() => expect(cue(pip.document)).toBeUndefined())
      expect((await getSettings()).secondarySubtitlesEnabled).toBe(false)
      expect(pressShortcut(false, pip)).toBe(true)
      await vi.waitFor(() => expect(cue(pip.document)).toBe('Second line'))
      pip.dispatchEvent(new Event('pagehide'))
      await vi.waitFor(() => expect(cue(document)).toBe('Second line'))
      expect(cue(pip.document)).toBeUndefined()
      expect(download).toHaveBeenCalledTimes(2)
    } finally {
      pip.dispatchEvent(new Event('pagehide'))
      Reflect.deleteProperty(window, 'documentPictureInPicture')
      await saveSettings(DEFAULT_SETTINGS)
    }
  })
})
