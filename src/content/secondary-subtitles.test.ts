import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SecondarySubtitleTracks } from '@/shared/netflix-api'
import { createSecondarySubtitles } from './secondary-subtitles'
import { sendNetflixApi } from './netflix-api-client'
import { CaptionDownloadError, fetchCaption } from './netflix-caption-download'
import { markPipDocument } from './pip/pip-document'
import { PIP_SUBTITLE_ID } from './pip/pip-subtitle-mirror'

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
  primaryTrackKey: null,
  resolvedLanguage: 'en',
  resolvedTrackKey: '123:session:en',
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
        captionMetadata: {
          key: (action === 'getCaptionMetadata' ? tracks.primaryTrackKey : tracks.resolvedTrackKey)!,
          watchId: tracks.watchId,
          url: action === 'getCaptionMetadata' ? 'https://a.nflxvideo.net/main.vtt' : 'https://a.nflxvideo.net/track.vtt',
          currentMs: 1500,
        },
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

  tracks = { ...tracks, languages: [], primaryLanguage: 'en', resolvedLanguage: null, resolvedTrackKey: null }
  await vi.advanceTimersByTimeAsync(1000)
  expect(secondary()).toBeNull()
})

it.each([0.8, 1.2])('shows the line with its primary caption when its own start is %ss', async start => {
  tracks.primaryTrackKey = '123:session:main'
  vi.mocked(fetchCaption).mockImplementation(async url => url.endsWith('/main.vtt')
    ? 'WEBVTT\n\n00:01.000 --> 00:02.500\n主字幕'
    : `WEBVTT\n\n00:0${start.toFixed(3)} --> 00:02.700\nTranslation`)
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.textContent = ''
  video.currentTime = 0.9
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()

  video.currentTime = 1
  primary.textContent = '主字幕'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('Translation')

  video.currentTime = 2.5
  primary.textContent = ''
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
})

it('waits for the visible primary and keeps the translation until that line disappears', async () => {
  tracks.primaryTrackKey = '123:session:main'
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:01.200 --> 00:02.700\nTranslation')
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:02.500\n主字幕')
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.replaceChildren()
  video.currentTime = 1
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()

  video.currentTime = 1.08
  primary.textContent = '主字幕'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('Translation')

  video.currentTime = 2.5
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()?.textContent).toBe('Translation')
  video.currentTime = 2.58
  primary.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
})

it('follows early and late native replacements without showing two consecutive translations at once', async () => {
  tracks.primaryTrackKey = '123:session:main'
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:02.000\nA\n\n00:02.000 --> 00:03.000\nB\n\n00:03.000 --> 00:04.000\nC')
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:02.000\n甲\n\n00:02.000 --> 00:03.000\n乙\n\n00:03.000 --> 00:04.000\n丙')
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.textContent = '甲'
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('A')

  video.currentTime = 2.06
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()?.textContent).toBe('A')
  primary.firstChild!.textContent = '乙'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('B')

  video.currentTime = 2.92
  primary.innerHTML = '<ruby>丙<rt>へい</rt></ruby>'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('C')
  video.currentTime = 3.92
  primary.replaceChildren()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
})

it('does not flash an early translation while the primary document is loading', async () => {
  tracks.primaryTrackKey = '123:session:main'
  let finish!: (body: string) => void
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:00.800 --> 00:02.000\nTranslation')
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.replaceChildren()
  video.currentTime = 0.9
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()

  finish('WEBVTT\n\n00:01.000 --> 00:02.000\n主字幕')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
  video.currentTime = 0.96
  primary.textContent = '主字幕'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('Translation')
})

it('follows the outer edges of a split translation and retains the internal gap and an unpaired sign', async () => {
  tracks.primaryTrackKey = '123:session:main'
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:01.200 --> 00:02.000\nFirst\n\n00:02.120 --> 00:03.200\nSecond\n\n00:05.000 --> 00:06.000\nSign')
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:03.000\n主字幕')
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.replaceChildren()
  video.currentTime = 1.05
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
  primary.textContent = '主字幕'
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('First')
  video.currentTime = 2.05
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()).toBeNull()
  video.currentTime = 2.12
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()?.textContent).toBe('Second')
  video.currentTime = 3.08
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()?.textContent).toBe('Second')
  primary.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
  video.currentTime = 5.1
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()?.textContent).toBe('Sign')
})

it('uses the scheduled cut when neighboring primary lines repeat the same words', async () => {
  tracks.primaryTrackKey = '123:session:main'
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:02.000\nFirst\n\n00:02.000 --> 00:03.000\nSecond')
    .mockResolvedValueOnce('WEBVTT\n\n00:01.000 --> 00:02.000\n主字幕\n\n00:02.000 --> 00:03.000\n主字幕')
  video.currentTime = 1.99
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('First')
  video.currentTime = 2
  video.dispatchEvent(new Event('timeupdate'))
  expect(secondary()?.textContent).toBe('Second')
  video.currentTime = 5
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()).toBeNull()
})

it.each([false, true])('tracks a lingering sign independently of dialogue (translated sign: %s)', async translated => {
  tracks.primaryTrackKey = '123:session:main'
  const signCue = translated ? '00:00.000 --> 00:04.000\nSign\n\n' : ''
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n' + signCue + '00:01.000 --> 00:02.000\nTranslation')
    .mockResolvedValueOnce('WEBVTT\n\n00:00.000 --> 00:04.000\n看板\n\n00:01.000 --> 00:02.000\n主字幕')
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  const sign = document.createElement('div')
  sign.className = 'player-timedtext-text'
  sign.textContent = '看板'
  sign.getBoundingClientRect = () => rect(25, 30)
  primary.before(sign)
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe(translated ? 'Sign\nTranslation' : 'Translation')
  video.currentTime = 1.92
  primary.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe(translated ? 'Sign' : undefined)
  sign.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
})

it('updates at cue boundaries during double-speed playback without a video event or primary text change', async () => {
  let time = 0.9
  let playing = true
  Object.defineProperties(video, {
    currentTime: { get: () => time },
    paused: { get: () => !playing },
    readyState: { value: HTMLMediaElement.HAVE_ENOUGH_DATA },
  })
  video.playbackRate = 2
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
  time = 1
  await vi.advanceTimersByTimeAsync(50)
  expect(secondary()?.textContent).toBe('One & two')

  playing = false
  video.dispatchEvent(new Event('pause'))
  await vi.advanceTimersByTimeAsync(500)
  expect(secondary()?.textContent).toBe('One & two')
  time = 5.9
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()?.textContent).toBe('Next')
  playing = true
  video.dispatchEvent(new Event('playing'))
  time = 6
  await vi.advanceTimersByTimeAsync(50)
  expect(secondary()).toBeNull()
})

it('keeps independent translations when the primary document fails and aligns after retrying', async () => {
  tracks.primaryTrackKey = '123:session:main'
  const secondaryDocument = 'WEBVTT\n\n00:01.200 --> 00:02.700\nTranslation'
  vi.mocked(fetchCaption).mockResolvedValueOnce(secondaryDocument).mockRejectedValueOnce(new Error('unavailable'))
    .mockResolvedValue('WEBVTT\n\n00:01.000 --> 00:02.500\nPrimary')
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('Translation')
  await expect(controller.readInfo(false)).resolves.toMatchObject({ status: 'ready' })
  video.currentTime = 1.1
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()).toBeNull()
  await vi.advanceTimersByTimeAsync(5000)
  expect(secondary()?.textContent).toBe('Translation')
  expect(fetchCaption).toHaveBeenCalledTimes(3)
})

it('discards timings from a replaced primary track even when its language stays the same', async () => {
  tracks.primaryTrackKey = '123:session:regular'
  let finishOld!: (body: string) => void
  vi.mocked(fetchCaption)
    .mockResolvedValueOnce('WEBVTT\n\n00:01.200 --> 00:02.700\nTranslation')
    .mockImplementationOnce(() => new Promise(resolve => { finishOld = resolve }))
    .mockResolvedValueOnce('WEBVTT\n\n00:01.300 --> 00:02.800\nPrimary CC')
  video.currentTime = 1.25
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('Translation')
  tracks = { ...tracks, primaryTrackKey: '123:session:cc' }
  await vi.advanceTimersByTimeAsync(1000)
  finishOld('WEBVTT\n\n00:01.000 --> 00:02.500\nOld primary')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()).toBeNull()
  video.currentTime = 1.3
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()?.textContent).toBe('Translation')
  expect(fetchCaption).toHaveBeenCalledTimes(3)
})

it('renders a regional track for a generic preference and reloads when the exact track appears', async () => {
  tracks = { ...tracks, languages: ['en-US'], resolvedLanguage: 'en-US', resolvedTrackKey: '123:session:en-US' }
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(sendNetflixApi).toHaveBeenCalledWith('getSecondarySubtitleTracks', undefined, undefined, undefined, 'en')
  expect(secondary()?.lang).toBe('en-US')
  expect(secondary()?.textContent).toBe('One & two')
  await expect(controller.readInfo(false)).resolves.toMatchObject({
    status: 'ready', preferredLanguage: 'en', resolvedLanguage: 'en-US',
  })

  tracks = { ...tracks, languages: ['en-US', 'en'], resolvedLanguage: 'en', resolvedTrackKey: '123:session:en' }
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

it.each(['cached', 'downloading'] as const)('reloads a replaced same-language track while the original is %s', async state => {
  tracks = { ...tracks, resolvedTrackKey: '123:session:en-cc' }
  let finish: ((text: string) => void) | undefined
  if (state === 'downloading') {
    vi.mocked(fetchCaption).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  }
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  if (state === 'cached') expect(secondary()?.textContent).toBe('One & two')

  tracks = { ...tracks, resolvedTrackKey: '123:session:en-regular' }
  vi.mocked(fetchCaption).mockResolvedValue('WEBVTT\n\n00:01.000 --> 00:02.000\nRegular English')
  finish?.('WEBVTT\n\n00:01.000 --> 00:02.000\nOld CC')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).not.toBe('Old CC')
  await vi.advanceTimersByTimeAsync(1000)
  expect(secondary()?.textContent).toBe('Regular English')
  expect(fetchCaption).toHaveBeenCalledTimes(2)
})

it('retains both lines of an indented TTML caption following an explicit line break', async () => {
  vi.mocked(fetchCaption).mockResolvedValue(`<tt xmlns="http://www.w3.org/ns/ttml"><body><div>
    <p begin="1s" end="2s"><span>First &amp; second</span><br/>
      <span>Third &amp; fourth</span></p>
  </div></body></tt>`)
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.textContent).toBe('First & second\nThird & fourth')
})

it('positions above the highest direct-text Netflix caption and uses its font size', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.className = 'player-timedtext'
  primary.innerHTML = '<div class="player-timedtext-text-container">First</div><div class="player-timedtext-text-container">Second</div>'
  for (const [index, line] of Array.from(primary.children).entries()) {
    (line as HTMLElement).style.fontSize = '20px'
    line.getBoundingClientRect = () => rect(340 + 30 * index, 24)
  }
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('20px')
  expect(window.innerHeight - parseFloat(secondary()!.style.bottom)).toBe(333)
})

it('measures the ruby base font and keeps the overlay above its annotation', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.innerHTML = '<ruby style="font-size:32px">漢字<rt style="font-size:16px">かんじ</rt></ruby>'
  const range = document.createRange()
  range.getBoundingClientRect = () => range.startContainer.parentElement?.closest('rt') ? rect(350, 16) : rect(368, 32)
  const createRange = vi.spyOn(document, 'createRange').mockReturnValue(range)
  try {
    controller.updateLanguage('en')
    await vi.advanceTimersByTimeAsync(0)
    expect(secondary()?.style.fontSize).toBe('32px')
    expect(window.innerHeight - parseFloat(secondary()!.style.bottom)).toBeCloseTo(350 - 32 * .35)
    primary.replaceChildren()
    await vi.advanceTimersByTimeAsync(0)
    expect(secondary()?.style.fontSize).toBe('32px')
  } finally { createRange.mockRestore() }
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

it('swaps a multiline stack in place and restores Netflix rows on position changes and cue gaps', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.className = 'player-timedtext'
  primary.innerHTML = '<div class="player-timedtext-text-container">First</div><div class="player-timedtext-text-container">Second</div>'
  const cancel = vi.fn()
  const animate = vi.fn(() => ({ cancel }))
  for (const [index, row] of Array.from(primary.children).entries()) {
    (row as HTMLElement).style.fontSize = '20px'
    row.getBoundingClientRect = () => rect(390 + 30 * index, 24)
    Object.defineProperty(row, 'animate', { value: animate })
  }
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  const overlay = secondary()!
  overlay.getBoundingClientRect = () => rect(0, 48)
  const appearance = { sizePercent: 100, backgroundOpacityPercent: 0 }
  controller.updateAppearance({ ...appearance, position: 'below' }, 'medium')
  expect(window.innerHeight - parseFloat(overlay.style.bottom)).toBe(444)
  expect(animate).toHaveBeenCalledTimes(2)
  expect(animate.mock.calls[0]).toEqual([
    Array(2).fill({ translate: '0 -55px', composite: 'add' }), { duration: 0, fill: 'both' },
  ])
  controller.updateAppearance({ ...appearance, position: 'above' }, 'medium')
  expect(cancel).toHaveBeenCalledTimes(2)
  expect(window.innerHeight - parseFloat(overlay.style.bottom)).toBe(383)
  controller.updateAppearance({ ...appearance, position: 'below' }, 'medium')
  video.currentTime = 3
  video.dispatchEvent(new Event('seeked'))
  expect(secondary()).toBeNull()
  expect(cancel).toHaveBeenCalledTimes(4)
  expect(fetchCaption).toHaveBeenCalledOnce()
})

it.each(['', 'player-timedtext-text-container'])('moves only the lower PiP background and restores it with upper row class "%s"', async signClass => {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const pip = iframe.contentDocument!
  markPipDocument(pip)
  pip.body.innerHTML = `<div><div id="${PIP_SUBTITLE_ID}"><div data-uia="subtitle-text">
    <svg data-pip-subtitle-background-shape="translucent"><path d="original"/></svg>
    <div class="${signClass}"><span data-pip-subtitle-background>Sign</span></div>
    <div><span data-pip-subtitle-background>Dialogue</span></div>
  </div></div></div>`
  pip.body.firstElementChild!.prepend(video)
  const frame = pip.querySelector<HTMLElement>('[data-uia="subtitle-text"]')!
  frame.getBoundingClientRect = () => rect(0, 450)
  const [sign, dialogue] = frame.querySelectorAll<HTMLElement>('[data-pip-subtitle-background]')
  sign.getBoundingClientRect = () => rect(20, 24)
  let shift = 0
  dialogue.style.fontSize = '20px'
  dialogue.getBoundingClientRect = () => rect(390 + shift, 24)
  Object.defineProperty(dialogue, 'animate', { value: ([keyframe]: Keyframe[]) => {
    expect(keyframe.position).toBe('relative')
    shift = Number(String(keyframe.top).match(/\+ (-?[\d.]+)px\)$/)?.[1])
    return { cancel: () => { shift = 0 } }
  } })
  const range = pip.createRange()
  range.getBoundingClientRect = () => range.startContainer.parentElement!.getBoundingClientRect()
  vi.spyOn(pip, 'createRange').mockReturnValue(range)
  controller = createSecondarySubtitles(() => video)
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  const overlay = pip.getElementById('shortcut-override-secondary-subtitles')!
  overlay.getBoundingClientRect = () => rect(0, 48)
  controller.updateAppearance({ position: 'below', sizePercent: 100, backgroundOpacityPercent: 0 }, 'medium')
  const outline = frame.querySelector('path')!
  expect(shift).toBe(-55)
  // The shared background renderer uses a corner radius of 15% of the row height.
  expect(outline.getAttribute('d')).toContain('M 3.6 20 ')
  expect(outline.getAttribute('d')).toContain('M 3.6 335 ')
  video.currentTime = 3
  video.dispatchEvent(new Event('seeked'))
  expect(shift).toBe(0)
  expect(outline.getAttribute('d')).toBe('original')
})

it('follows a mirrored fallback subtitle source between video events', async () => {
  const iframe = document.createElement('iframe')
  document.body.append(iframe)
  const pip = iframe.contentDocument!
  markPipDocument(pip)
  pip.body.innerHTML = `<div><div id="${PIP_SUBTITLE_ID}"><div class="timedtext"><span>Dialogue</span></div></div></div>`
  pip.body.firstElementChild!.prepend(video)
  const mirror = pip.getElementById(PIP_SUBTITLE_ID)!
  Object.defineProperty(mirror, 'animate', { value: () => ({ cancel: vi.fn() }) })
  const line = mirror.querySelector('span')!
  line.style.fontSize = '20px'
  let top = 390
  const range = pip.createRange()
  range.getBoundingClientRect = () => rect(top, 24)
  vi.spyOn(pip, 'createRange').mockReturnValue(range)
  controller = createSecondarySubtitles(() => video)
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  const overlay = pip.getElementById('shortcut-override-secondary-subtitles')!
  const bottom = () => pip.defaultView!.innerHeight - parseFloat(overlay.style.bottom)
  expect(bottom()).toBe(383)

  controller.updateAppearance({ position: 'below', sizePercent: 100, backgroundOpacityPercent: 0 }, 'medium')
  expect(bottom()).toBe(414)
  top = 315
  ;(line.firstChild as Text).data = 'Next dialogue'
  await vi.advanceTimersByTimeAsync(0)
  expect(bottom()).toBe(339)
})

it('moves a zoomed primary line by the full screen distance without currentCSSZoom', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.className = 'player-timedtext'
  primary.innerHTML = '<span style="display:inline-block;zoom:50%;font-size:40px">Dialogue</span>'
  const line = primary.querySelector('span')!
  Object.defineProperty(line, 'currentCSSZoom', { value: undefined })
  const animate = vi.fn(() => ({ cancel: vi.fn() }))
  Object.defineProperty(line, 'animate', { value: animate })
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  const overlay = secondary()!
  overlay.getBoundingClientRect = () => rect(0, 48)
  controller.updateAppearance({ position: 'below', sizePercent: 100, backgroundOpacityPercent: 0 }, 50)
  expect(overlay.style.fontSize).toBe('20px')
  expect(animate).toHaveBeenLastCalledWith(Array(2).fill({ translate: '0 -110px', composite: 'add' }), { duration: 0, fill: 'both' })
})

it('scales against the primary caption text and updates its background without reloading the cue', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.style.fontSize = '22px'
  primary.innerHTML = '<span style="font-size: 32px">主字幕</span>'
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('32px')

  controller.updateAppearance({ position: 'above', sizePercent: 75, backgroundOpacityPercent: 55 }, 'medium')
  expect(secondary()?.style.fontSize).toBe('24px')
  expect(secondary()?.style.backgroundColor).toBe('rgba(0, 0, 0, 0.55)')
  expect(secondary()?.style.width).toBe('max-content')
  expect(primary.style.backgroundColor).toBe('')
  expect(fetchCaption).toHaveBeenCalledTimes(1)

  controller.updateAppearance({ position: 'above', sizePercent: 75, backgroundOpacityPercent: 0 }, 'medium')
  expect(secondary()?.style.backgroundColor).toBe('')
  expect(secondary()?.style.padding).toBe('')
})

it('follows the primary subtitle zoom and retains the last measured size across primary cue gaps', async () => {
  const primary = document.querySelector<HTMLElement>('.player-timedtext-text')!
  primary.style.fontSize = '32px'
  controller.updateAppearance({ position: 'above', sizePercent: 80, backgroundOpacityPercent: 0 }, 'medium')
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('25.6px')

  primary.style.zoom = '1.25'
  controller.updateAppearance({ position: 'above', sizePercent: 80, backgroundOpacityPercent: 0 }, 'large')
  expect(secondary()?.style.fontSize).toBe('32px')

  primary.remove()
  await vi.advanceTimersByTimeAsync(0)
  expect(secondary()?.style.fontSize).toBe('32px')

  controller.updateAppearance({ position: 'above', sizePercent: 80, backgroundOpacityPercent: 0 }, 'medium')
  expect(secondary()?.style.fontSize).toBe('25.6px')
})

it('discards a late subtitle download after navigation to an episode without the selected language', async () => {
  let finish: (body: string) => void
  vi.mocked(fetchCaption).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  controller.updateLanguage('en')
  await vi.advanceTimersByTimeAsync(0)
  expect(fetchCaption).toHaveBeenCalledTimes(1)

  window.history.replaceState(null, '', '/watch/456')
  tracks = { ...tracks, watchId: '456', sessionId: 'next-session', languages: [], resolvedLanguage: null, resolvedTrackKey: null }
  finish!('WEBVTT\n\n00:01.000 --> 00:02.000\nOld episode')
  await vi.advanceTimersByTimeAsync(1000)

  expect(secondary()).toBeNull()
  expect(fetchCaption).toHaveBeenCalledTimes(1)
  await expect(controller.readInfo(false)).resolves.toMatchObject({ watchId: '456', status: 'unavailable' })
})
