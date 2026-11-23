import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SecondarySubtitleTracks } from '@/shared/netflix-api'
import { createSecondarySubtitles } from './secondary-subtitles'
import { sendNetflixApi } from './netflix-api-client'
import { CaptionDownloadError, fetchCaption } from './netflix-caption-download'

vi.mock('./netflix-api-client', () => ({ sendNetflixApi: vi.fn() }))
vi.mock('./netflix-caption-download', async importOriginal => ({
  ...await importOriginal<typeof import('./netflix-caption-download')>(),
  fetchCaption: vi.fn(),
}))

const responseTracks: SecondarySubtitleTracks = {
  watchId: '123',
  sessionId: 'session',
  languages: ['en'],
  primaryLanguage: 'ja',
  primaryEnabled: true,
  resolvedLanguage: 'en',
}
let tracks: SecondarySubtitleTracks
let controller: ReturnType<typeof createSecondarySubtitles>
let video: HTMLVideoElement
const secondary = () => document.getElementById('shortcut-override-secondary-subtitles')

const rect = (top: number, height: number) =>
  ({ x: 0, y: top, left: 0, right: 800, width: 800, top, bottom: top + height, height }) as DOMRect

beforeEach(() => {
  vi.useFakeTimers()
  window.history.replaceState(null, '', '/watch/123')
  document.body.innerHTML = '<div class="watch-video"><video></video><div class="player-timedtext-text">主字幕</div></div>'
  video = document.querySelector('video')!
  video.getBoundingClientRect = () => rect(0, 450)
  document.querySelector<HTMLElement>('.player-timedtext-text')!.getBoundingClientRect = () => rect(390, 30)
  video.currentTime = 1.5
  tracks = structuredClone(responseTracks)
  controller = createSecondarySubtitles()
  vi.mocked(sendNetflixApi).mockImplementation(async action => ({
    success: true,
    result: {
      action, playerApiFound: true, sessionIds: [tracks.sessionId], sessionId: tracks.sessionId, playerFound: true, seekCalled: false,
      ...(action === 'getSecondarySubtitleTracks' ? { secondarySubtitleTracks: tracks } : {
        captionMetadata: { key: '123:session:en', watchId: tracks.watchId, url: 'https://a.nflxvideo.net/track.vtt', currentMs: 1500 },
      }),
    },
  }))
  vi.mocked(fetchCaption).mockResolvedValue('WEBVTT\n\n00:01.000 --> 00:02.000\n<i>One &amp; two</i>\n\n00:05.000 --> 00:06.000\nNext')
})

afterEach(() => {
  controller.updateLanguage(null)
  window.history.replaceState(null, '', '/')
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.resetAllMocks()
})

it('renders a second cue above the Netflix caption and updates when the video seeks', async () => {
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('One & two')
  expect(secondary()?.style.bottom).toBe(`${window.innerHeight - (390 - 17 * .35)}px`)
  expect(document.querySelector('.player-timedtext-text')?.textContent).toBe('主字幕')
  expect(sendNetflixApi).toHaveBeenCalledWith('getSecondaryCaptionMetadata', undefined, undefined, undefined, 'en')

  video.currentTime = 2
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()).toBeNull()

  video.currentTime = 5.4
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()?.textContent).toBe('Next')

  tracks = { ...tracks, languages: [], primaryLanguage: 'en', resolvedLanguage: null }
  await vi.advanceTimersByTimeAsync(1000)
  expect(secondary()).toBeNull()
})

it('renders a regional track for a generic preference and reloads when the exact track appears', async () => {
  tracks = { ...tracks, languages: ['en-US'], resolvedLanguage: 'en-US' }
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(sendNetflixApi).toHaveBeenCalledWith('getSecondarySubtitleTracks', undefined, undefined, undefined, 'en')
  expect(secondary()?.lang).toBe('en-US')
  expect(secondary()?.textContent).toBe('One & two')
  await expect(controller.readInfo(false)).resolves.toMatchObject({
    status: 'ready', preferredLanguage: 'en', resolvedLanguage: 'en-US',
  })

  tracks = { ...tracks, languages: ['en-US', 'en'], resolvedLanguage: 'en' }
  vi.mocked(fetchCaption).mockResolvedValue('WEBVTT\n\n00:01.000 --> 00:02.000\nExact track')
  await vi.advanceTimersByTimeAsync(1000)
  expect(fetchCaption).toHaveBeenCalledTimes(2)
  expect(secondary()?.lang).toBe('en')
  expect(secondary()?.textContent).toBe('Exact track')
})

it('preserves the permission error and allows retry after the primary subtitle is re-enabled', async () => {
  vi.mocked(fetchCaption).mockRejectedValueOnce(new CaptionDownloadError('permission'))
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  await expect(controller.readInfo(false)).resolves.toMatchObject({ status: 'permission' })

  tracks = { ...tracks, primaryEnabled: false }
  await vi.advanceTimersByTimeAsync(1000)
  await expect(controller.readInfo(false)).resolves.toMatchObject({ status: 'unavailable' })

  tracks = { ...tracks, primaryEnabled: true }
  await vi.advanceTimersByTimeAsync(1000)
  await expect(controller.readInfo(false)).resolves.toMatchObject({ status: 'permission' })
  expect(fetchCaption).toHaveBeenCalledTimes(1)

  await controller.readInfo(true)
  await vi.advanceTimersByTimeAsync(0)
  expect(fetchCaption).toHaveBeenCalledTimes(2)
  expect(secondary()?.textContent).toBe('One & two')
})

it.each(['mounted late', 'moved up', 'rewrapped after a text change'] as const)('avoids overlap when the primary caption is %s between video events', async change => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  const host = primary.parentElement!
  if (change === 'mounted late') primary.remove()
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  const overlay = secondary()!
  expect(overlay.textContent).toBe('One & two')

  const primaryTop = 345
  expect(window.innerHeight - parseFloat(overlay.style.bottom)).toBeGreaterThan(primaryTop)
  primary.getBoundingClientRect = () => rect(primaryTop, 60)
  if (change === 'mounted late') host.append(primary)
  else if (change === 'moved up') primary.style.top = `${primaryTop}px`
  else (primary.firstChild as Text).data = '主字幕換成較長的文字'

  // Netflix can paint the new layout before the next timeupdate. The overlay
  // needs to move within that frame, even if playback is paused.
  await vi.advanceTimersByTimeAsync(20)
  expect(window.innerHeight - parseFloat(overlay.style.bottom)).toBeLessThan(primaryTop)
})

it('scales against the primary caption text and updates its background without reloading the cue', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.style.fontSize = '22px'
  primary.innerHTML = '<span style="font-size: 32px">主字幕</span>'
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('32px')

  controller.updateAppearance({ sizePercent: 75, backgroundOpacityPercent: 55 }, 'medium')
  expect(secondary()?.style.fontSize).toBe('24px')
  expect(secondary()?.style.backgroundColor).toBe('rgba(0, 0, 0, 0.55)')
  expect(secondary()?.style.width).toBe('max-content')
  expect(primary.style.backgroundColor).toBe('')
  expect(fetchCaption).toHaveBeenCalledTimes(1)

  controller.updateAppearance({ sizePercent: 75, backgroundOpacityPercent: 0 }, 'medium')
  expect(secondary()?.style.backgroundColor).toBe('')
  expect(secondary()?.style.padding).toBe('')
})

it('follows the primary subtitle zoom and retains the last measured size across primary cue gaps', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.style.fontSize = '32px'
  controller.updateAppearance({ sizePercent: 80, backgroundOpacityPercent: 0 }, 'medium')
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('25.6px')

  primary.style.zoom = '1.25'
  controller.updateAppearance({ sizePercent: 80, backgroundOpacityPercent: 0 }, 'large')
  expect(secondary()?.style.fontSize).toBe('32px')

  primary.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('32px')

  controller.updateAppearance({ sizePercent: 80, backgroundOpacityPercent: 0 }, 'medium')
  expect(secondary()?.style.fontSize).toBe('25.6px')
})

it('discards a late subtitle download after navigation to an episode without the selected language', async () => {
  let finish: (body: string) => void
  vi.mocked(fetchCaption).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(fetchCaption).toHaveBeenCalledTimes(1)

  window.history.replaceState(null, '', '/watch/456')
  tracks = { ...tracks, watchId: '456', sessionId: 'next-session', languages: [], resolvedLanguage: null }
  finish!('WEBVTT\n\n00:01.000 --> 00:02.000\nOld episode')
  await vi.advanceTimersByTimeAsync(1000)

  expect(secondary()).toBeNull()
  expect(fetchCaption).toHaveBeenCalledTimes(1)
  await expect(controller.readInfo(false)).resolves.toMatchObject({ watchId: '456', status: 'unavailable' })
})
