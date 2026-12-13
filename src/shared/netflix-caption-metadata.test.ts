import { afterEach, expect, it, vi } from 'vitest'
import { getCaptionMetadata } from './netflix-caption-metadata'
import { executeNetflixPageApi } from './netflix-page-api-executor'

afterEach(() => { vi.unstubAllGlobals(); window.history.replaceState(null, '', '/') })

function installCaptionPlayer(player: object, MediaSession: unknown) {
  window.history.replaceState(null, '', '/watch/123')
  const videoPlayer = { getAllPlayerSessionIds: () => ['current'], getVideoPlayerBySessionId: () => player }
  vi.stubGlobal('netflix', {
    appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer }) } } },
    player: { MediaSession },
  })
}

it('resolves a reused track ID only for the current episode, including in shared catalogues', () => {
  const ref = { trackId: 'fr-main' }
  const current = { ...ref, url: 'https://a.nflxvideo.net/current.xml' }
  const other = { ...ref, url: 'https://a.nflxvideo.net/previous.xml' }
  const shared = { unlabelled: [other], sessions: [{ movieId: 111, tracks: [other] }] }
  const player = {
    getCurrentTime: () => 3500, getTimedTextTrack: () => ref.trackId,
    getTimedTextTrackList: () => [ref], getInternalPlayer: () => ({ shared, tracks: player.internalTracks }),
    internalTracks: [current],
  }
  installCaptionPlayer(player, shared)
  expect(getCaptionMetadata().url).toBe(current.url)
  player.internalTracks = []
  expect(() => getCaptionMetadata()).toThrow('document')
  shared.sessions.push({ movieId: 123, tracks: [current] })
  expect(getCaptionMetadata().url).toBe(current.url)
  shared.sessions.length = 0
  expect(() => getCaptionMetadata()).toThrow('document')
})

it.each([{ isNoneTrack: true }, { isForcedNarrative: true }])('rejects off tracks returned by string reference (%o)', flag => {
  const track = { trackId: 'off', ...flag, url: 'https://a.nflxvideo.net/off.xml' }
  const player = {
    getCurrentTime: () => 3500, getTextTrack: () => track.trackId,
    getTextTrackList: () => [{ trackId: track.trackId, url: track.url, isNoneTrack: false, isForcedNarrative: false }],
    getTimedTextTrackList: () => [track], internalTracks: [track],
  }
  installCaptionPlayer(player, {})
  expect(() => getCaptionMetadata()).toThrow('track')
  player.getTimedTextTrackList = () => []
  // Only the internal representation identifies the public URL as an Off track.
  expect(executeNetflixPageApi('getSubtitleState').subtitlesEnabled).toBe(false)
  expect(executeNetflixPageApi('cycleSubtitleTrack').subtitleCycleOutcome).toBe('no-tracks-available')
  expect(() => getCaptionMetadata()).toThrow('track')
  expect(() => getCaptionMetadata('getCaptionSelection')).toThrow('track')
  player.getTextTrackList = () => []
  expect(() => getCaptionMetadata()).toThrow('track')
})

it.each([
  ['isNoneTrack', 'none-track'],
  ['isForcedNarrative', 'forced-narrative'],
])('resolves %s before deduplicating the two Netflix track lists', (flag, mode) => {
  const off = { trackId: 'off', bcp47: 'en' }
  const setTextTrack = vi.fn()
  installCaptionPlayer({
    getCurrentTime: () => 3500, getTextTrack: () => off.trackId, setTextTrack,
    getTextTrackList: () => [off], getTimedTextTrackList: () => [{ ...off, [flag]: true }],
  }, {})
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  for (const execute of [executeNetflixPageApi, injected]) {
    expect(execute('getCaptionSelection').error).toBe('track')
    expect(execute('getSecondarySubtitleTracks').secondarySubtitleTracks).toMatchObject({ primaryEnabled: false, languages: [] })
    expect(execute('getSubtitleState').subtitlesEnabled).toBe(false)
    expect(execute('diagnose').subtitleDiagnostics).toBe(`0 selectable (1 total, off: ${mode})`)
    expect(execute('cycleSubtitleTrack').subtitleCycleOutcome).toBe('no-tracks-available')
    expect(setTextTrack).not.toHaveBeenCalled()
  }
})

it('follows string and object aliases while cycling and passes original tracks to Netflix', () => {
  const first = { trackId: 'en', bcp47: 'en' }
  const second = { trackId: 'ja', bcp47: 'ja' }
  const forced = { id: 'private', rawTrackType: 'FORCED_NARRATIVE' }
  let selected: string | { id: string } = 'public'
  const setTextTrack = vi.fn()
  installCaptionPlayer({
    getCurrentTime: () => 3500, getTextTrack: () => selected, setTextTrack,
    getTextTrackList: () => [{ trackId: 'public', new_track_id: 'alias' }, first, second],
    getTimedTextTrackList: () => [forced, { id: 'alias', new_track_id: 'private' }, { trackId: 'en', id: 'en-alias' }],
  }, {})
  expect(executeNetflixPageApi('getSubtitleState').subtitlesEnabled).toBe(false)
  expect(executeNetflixPageApi('diagnose').subtitleDiagnostics).toBe('2 selectable (3 total, off: forced-narrative)')
  executeNetflixPageApi('cycleSubtitleTrack')
  expect(setTextTrack.mock.calls[0][0]).toBe(first)
  selected = { id: 'en-alias' }
  executeNetflixPageApi('cycleSubtitleTrack')
  expect(setTextTrack.mock.calls[1][0]).toBe(second)
  executeNetflixPageApi('toggleSubtitles')
  expect(setTextTrack.mock.calls[2][0]).toBe(forced)
})

it('recognizes an unlisted selection from the current session without exposing private tracks to the setter', () => {
  const off = { trackId: 'public', new_track_id: 'internal' }
  const regular = { id: 'ja', bcp47: 'ja', isNoneTrack: false, isForcedNarrative: false }
  const setTextTrack = vi.fn()
  let selected = { trackId: 'public' }
  const player = {
    getTextTrack: () => selected, getTextTrackList: () => [regular], setTextTrack,
    getInternalPlayer: () => ({ tracks: [{ id: 'public', isNoneTrack: true }] }),
  }
  installCaptionPlayer(player, {})
  expect(executeNetflixPageApi('getSubtitleState').subtitlesEnabled).toBe(false)
  expect(executeNetflixPageApi('diagnose').subtitleDiagnostics).toBe('1 selectable (1 total, off: dom-fallback)')
  expect(setTextTrack).not.toHaveBeenCalled()
  selected = { trackId: 'ja' }
  installCaptionPlayer({ ...player, getTextTrackList: () => [off, regular] }, {})
  expect(executeNetflixPageApi('toggleSubtitles').subtitlesEnabled).toBe(false)
  expect(setTextTrack.mock.calls[0][0]).toBe(off)
})

it('reads explicit public track flags without inspecting delivery data or player internals', () => {
  const getInternalPlayer = vi.fn()
  const track = { trackId: 'en', bcp47: 'en', isNoneTrack: false, isForcedNarrative: false,
    get url() { throw new Error('no delivery lookup during playback controls') } }
  installCaptionPlayer({ getTextTrackList: () => [track], getTextTrack: () => track, getInternalPlayer }, {})
  expect(executeNetflixPageApi('getSubtitleState').subtitlesEnabled).toBe(true)
  expect(getInternalPlayer).not.toHaveBeenCalled()
})

it('rejects stale sessions and aliases into an unlabelled shared catalogue', () => {
  const previous = { trackId: 'fr', url: 'https://a.nflxvideo.net/previous.xml' }
  const current = { trackId: 'fr', url: 'https://a.nflxvideo.net/current.xml' }
  const shared = { unlabelled: [previous], episodes: { '123': [current] } }
  const sessions = [{ sessionId: 'previous', tracks: [previous] }, { sessionId: 'current', tracks: [current] }]
  const player = { getCurrentTime: () => 500, getTextTrack: () => 'fr', getInternalPlayer: () => ({ sessions }) }
  installCaptionPlayer(player, {})
  expect(getCaptionMetadata().url).toBe(current.url)
  sessions.pop()
  expect(() => getCaptionMetadata()).toThrow('document')

  installCaptionPlayer({ ...player, getInternalPlayer: () => ({ tracks: shared.unlabelled }) }, shared)
  expect(getCaptionMetadata().url).toBe(current.url)
  shared.episodes['123'] = []
  expect(() => getCaptionMetadata()).toThrow('document')

  const keyed = { previous: [previous], current: [current] }
  const facade = { ...player, getInternalPlayer: () => ({ sessions: keyed }) }
  installCaptionPlayer(facade, { players: [facade] })
  expect(getCaptionMetadata().url).toBe(current.url)
})

it.each(['public', { trackId: 'public' }])('follows a public ID alias from %j to an internal forced narrative flag', selected => {
  const reference = { trackId: 'public', new_track_id: 'internal', url: 'https://a.nflxvideo.net/forced.xml' }
  const player = {
    getCurrentTime: () => 500, getTextTrack: () => selected, getTextTrackList: () => [reference],
    getInternalPlayer: () => ({ tracks: [{ id: 'internal', rawTrackType: 'FORCED_NARRATIVE' }] }),
  }
  installCaptionPlayer(player, {})
  expect(() => getCaptionMetadata()).toThrow('track')
  expect(() => getCaptionMetadata('getCaptionSelection')).toThrow('track')
})

it('resolves a string selection without inspecting the contents of media buffers', () => {
  const bytes = new Uint8Array(1024)
  const track = { trackId: 'en', url: 'https://a.nflxvideo.net/en.vtt' }
  installCaptionPlayer({ getCurrentTime: () => 500, getTextTrack: () => 'en' }, {
    sessionId: 'current', buffer: bytes, tracks: [track],
  })
  const descriptors = vi.spyOn(Object, 'getOwnPropertyDescriptors')
  try {
    expect(getCaptionMetadata('getCaptionSelection')).toMatchObject({ key: '123:current:en', url: track.url })
    expect(descriptors.mock.calls.some(([object]) => object === bytes)).toBe(false)
  } finally { descriptors.mockRestore() }
})

const secondaryTracks = (language = 'en') =>
  executeNetflixPageApi('getSecondarySubtitleTracks', undefined, [], [], language).secondarySubtitleTracks
const secondaryMetadata = (language = 'en') =>
  executeNetflixPageApi('getSecondaryCaptionMetadata', undefined, [], [], language)

it('recognizes a visible primary track known only by its session-scoped internal record', () => {
  const ja = { id: 'ja', bcp47: 'ja', isForcedNarrative: false }
  const en = { trackId: 'en', bcp47: 'en', url: 'https://a.nflxvideo.net/en.vtt' }
  const other = { sessionId: 'previous', tracks: [{ ...ja, isForcedNarrative: true }] }
  installCaptionPlayer({ getCurrentTime: () => 500, getTextTrack: () => 'ja',
    getTextTrackList: () => [en], getTimedTextVisibility: () => true,
  }, [other, { sessionId: 'current', tracks: [ja] }])
  expect(secondaryTracks()).toMatchObject({ primaryEnabled: true, primaryLanguage: 'ja', primaryTrackKey: '123:current:ja' })
  expect(secondaryMetadata().captionMetadata).toMatchObject({ key: '123:current:en', url: en.url })
  ja.isForcedNarrative = true
  expect(secondaryTracks()).toMatchObject({ primaryEnabled: false, primaryLanguage: null })
  expect(secondaryMetadata().error).toBe('track')
})

it.each(['public', 'internal'])('falls back to a readable %s CC document and prefers regular when available', source => {
  const main = { trackId: 'ja', bcp47: 'ja' }
  const regular = { trackId: 'en', bcp47: 'en', url: 'https://example.org/unsupported.xml' }
  const cc = { trackId: 'en-cc', new_track_id: 'cc-delivery', bcp47: 'en', rawTrackType: 'CLOSED_CAPTIONS' }
  const delivery = { id: 'cc-delivery', url: 'https://a.nflxvideo.net/cc.vtt' }
  const tracks = [main, regular, cc]
  installCaptionPlayer({ getCurrentTime: () => 500, getTextTrack: () => main,
    getTextTrackList: () => source === 'public' ? [...tracks, delivery] : tracks,
    internalTracks: source === 'internal' ? [delivery] : [],
  }, {})
  expect(secondaryTracks()).toMatchObject({ languages: ['en'], resolvedTrackKey: '123:current:en-cc' })
  expect(secondaryMetadata().captionMetadata).toMatchObject({ key: '123:current:en-cc', url: delivery.url })
  regular.url = 'https://a.nflxvideo.net/regular.vtt'
  expect(secondaryTracks()?.resolvedTrackKey).toBe('123:current:en')
  expect(secondaryMetadata().captionMetadata).toMatchObject({ key: '123:current:en', url: regular.url })
})

it('reuses one internal scan across polls while following public changes, titles and sessions', () => {
  let selected = 'ja'
  let visible = true
  const tracks = ['ja', 'en'].map(language => ({ trackId: language, bcp47: language, url: `https://a.nflxvideo.net/${language}.vtt` }))
  const internal = vi.fn(() => ({ tracks: [{ id: 'ja', bcp47: 'ja' }, { id: 'de', bcp47: 'de' }] }))
  const player = { getCurrentTime: () => 500, getTextTrack: () => selected, getTimedTextVisibility: () => visible,
    getTextTrackList: () => tracks.map(track => ({ ...track })), getInternalPlayer: internal }
  installCaptionPlayer(player, {})
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  const poll = () => injected('getSecondarySubtitleTracks', undefined, [], [], 'en').secondarySubtitleTracks
  for (const nextVisible of [true, false, true]) {
    visible = nextVisible
    expect(poll()?.primaryEnabled).toBe(nextVisible)
  }
  expect(internal).toHaveBeenCalledTimes(1)
  selected = 'de'
  expect(poll()?.primaryLanguage).toBe('de')
  expect(internal).toHaveBeenCalledTimes(2)
  tracks.push({ trackId: 'fr', bcp47: 'fr', url: 'https://a.nflxvideo.net/fr.vtt' })
  expect(poll()?.languages).toEqual(['ja', 'en', 'fr'])
  expect(internal).toHaveBeenCalledTimes(3)
  window.history.replaceState(null, '', '/watch/456')
  expect(poll()?.primaryTrackKey).toBe('456:current:de')
  expect(internal).toHaveBeenCalledTimes(4)
  const getAPI = () => ({ videoPlayer: { getAllPlayerSessionIds: () => ['next'], getVideoPlayerBySessionId: () => player } })
  vi.stubGlobal('netflix', { appContext: { state: { playerApp: { getAPI } } } })
  expect(poll()?.primaryTrackKey).toBe('456:next:de')
  expect(internal).toHaveBeenCalledTimes(5)
})

it('recovers a late internal primary and refreshes replaced private records without public changes', () => {
  const en = { trackId: 'en', bcp47: 'en', url: 'https://a.nflxvideo.net/en.vtt' }
  const internal: { id: string; bcp47: string; isForcedNarrative?: boolean }[] = []
  installCaptionPlayer({ getCurrentTime: () => 500, getTextTrack: () => 'ja',
    getTextTrackList: () => [en], getInternalPlayer: () => internal }, {})
  vi.useFakeTimers()
  try {
    expect(secondaryTracks()?.primaryEnabled).toBe(false)
    internal.push({ id: 'ja', bcp47: 'ja' })
    vi.advanceTimersByTime(5_000)
    expect(secondaryTracks()?.primaryEnabled).toBe(true)
    internal[0] = { id: 'ja', bcp47: 'ja', isForcedNarrative: true }
    vi.advanceTimersByTime(30_000)
    expect(secondaryTracks()?.primaryEnabled).toBe(false)
  } finally { vi.useRealTimers() }
})

it.each(['selected object', 'second list', 'internal alias', 'internal object', 'hidden regular'] as const)(
  'keeps full English available while the primary subtitle is off (%s)', mode => {
    const forced = { trackId: 'forced-en', new_track_id: 'internal-en', bcp47: 'en',
      url: mode === 'internal object' ? undefined : 'https://a.nflxvideo.net/forced.xml' }
    const flagged = { id: 'internal-en', isForcedNarrative: true }
    const english = { trackId: 'full-en', bcp47: 'en', url: 'https://a.nflxvideo.net/en.vtt' }
    const japanese = { trackId: 'ja', bcp47: 'ja', url: 'https://a.nflxvideo.net/ja.vtt' }
    let selected: { trackId: string; bcp47: string } | string = forced.trackId
    if (mode === 'selected object') selected = { ...forced, ...flagged }
    if (mode === 'internal object') selected = forced
    let visible = mode !== 'hidden regular'
    const player = {
      getCurrentTime: () => 500, getTextTrack: () => selected, getTimedTextVisibility: () => visible,
      getTextTrackList: () => mode === 'hidden regular' ? [english, japanese] : [
        mode === 'selected object' ? { ...forced, ...flagged } : forced, english, japanese,
      ],
      getTimedTextTrackList: () => mode === 'second list' ? [flagged] : [],
      getInternalPlayer: () => ({ tracks: mode === 'internal alias' || mode === 'internal object' ? [flagged] : [] }),
    }
    if (mode === 'hidden regular') selected = english
    installCaptionPlayer(player, {})
    expect(executeNetflixPageApi('getSubtitleState').subtitlesEnabled).toBe(false)
    const info = () => executeNetflixPageApi('getSecondarySubtitleTracks', undefined, [], [], 'en').secondarySubtitleTracks
    expect(info()).toMatchObject({ primaryEnabled: false, primaryLanguage: null, primaryTrackKey: null,
      languages: ['en', 'ja'], resolvedTrackKey: '123:current:full-en' })
    expect(executeNetflixPageApi('getSecondaryCaptionMetadata', undefined, [], [], 'en').error).toBe('track')

    selected = japanese
    visible = true
    expect(info()).toMatchObject({ primaryEnabled: true, primaryLanguage: 'ja', languages: ['en'], resolvedTrackKey: '123:current:full-en' })
    expect(executeNetflixPageApi('getSecondaryCaptionMetadata', undefined, [], [], 'en').captionMetadata?.url).toBe(english.url)
  })

it('resolves the selected track reference through the complete subtitle catalogue', () => {
  window.history.replaceState(null, '', '/watch/123')
  const selected = { trackId: 'ja-main', bcp47: 'ja' }
  const catalogue = { ...selected, ttDownloadables: { 'webvtt-lssdh': { downloadUrls: { main: 'https://a.nflxvideo.net/sub.vtt' } } } }
  const player = { getCurrentTime: () => 10000, getTextTrack: () => selected, getTextTrackList: () => [catalogue] }
  vi.stubGlobal('netflix', { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: { getAllPlayerSessionIds: () => ['session'], getVideoPlayerBySessionId: () => player } }) } } } })
  const expected = { key: '123:session:ja-main', url: 'https://a.nflxvideo.net/sub.vtt', currentMs: 10000 }
  expect(getCaptionMetadata()).toMatchObject(expected)
  // executeScript transfers the function body, not its imports or closures.
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  expect(injected('getCaptionMetadata').captionMetadata).toMatchObject(expected)
})

it.each(['nflximg.net', 'nflxext.com'])('rejects %s subtitle URLs in both bridge and serialized execution', domain => {
  window.history.replaceState(null, '', '/watch/123')
  const track = { trackId: 'en', url: `https://a.${domain}/sub.vtt` }
  const player = { getCurrentTime: () => 10000, getTextTrack: () => track, getTextTrackList: () => [track] }
  vi.stubGlobal('netflix', { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: { getAllPlayerSessionIds: () => ['session'], getVideoPlayerBySessionId: () => player } }) } } } })
  expect(() => getCaptionMetadata()).toThrow('document')
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  expect(injected('getCaptionMetadata')).toMatchObject({ error: 'document' })
  // A supported alternative on the same selected track must remain usable.
  Object.assign(track, { downloadUrls: { main: 'https://a.nflxvideo.net/sub.vtt' } })
  expect(getCaptionMetadata()).toMatchObject({ url: 'https://a.nflxvideo.net/sub.vtt' })
  expect(injected('getCaptionMetadata').captionMetadata).toMatchObject({ url: 'https://a.nflxvideo.net/sub.vtt' })
})

it('matches internal tracks across id and new_track_id and rejects forced narrative off tracks', () => {
  window.history.replaceState(null, '', '/watch/82000745')
  const selected = { trackId: 'T:2:0;1;fr;1;1;0;0;', bcp47: 'fr' }
  const internalCatalogue = [
    {
      id: '1762750366',
      new_track_id: 'T:2:0;1;fr;1;1;0;0;',
      ttDownloadables: {
        'imsc1.1': { downloadUrls: { main: 'https://c001.nflxvideo.net/sub.xml' } },
      },
    },
  ]
  const player = {
    getCurrentTime: () => 3902864,
    getTimedTextTrack: () => selected,
    getTimedTextTrackList: () => [selected],
    internalTracks: internalCatalogue,
  }
  vi.stubGlobal('netflix', {
    appContext: {
      state: {
        playerApp: {
          getAPI: () => ({
            videoPlayer: {
              getAllPlayerSessionIds: () => ['session'],
              getVideoPlayerBySessionId: () => player,
            },
          }),
        },
      },
    },
  })
  expect(getCaptionMetadata()).toMatchObject({
    key: '82000745:session:T:2:0;1;fr;1;1;0;0;',
    url: 'https://c001.nflxvideo.net/sub.xml',
    currentMs: 3902864,
  })

  // When subtitles are turned off onto a forced narrative track, treat it as off ('track').
  Object.assign(selected, { isForcedNarrative: true })
  expect(() => getCaptionMetadata()).toThrow('track')
  expect(() => getCaptionMetadata('getCaptionSelection')).toThrow('track')
})

it('reads an unselected language without changing the currently selected subtitle', () => {
  window.history.replaceState(null, '', '/watch/123')
  const main = { trackId: 'main', bcp47: 'ja' }
  const secondary = { trackId: 'secondary', bcp47: 'zh-Hant' }
  const cc = { trackId: 'zh-cc', bcp47: 'zh-Hant', rawTrackType: 'CLOSED_CAPTIONS' }
  const forced = { trackId: 'forced', bcp47: 'en', rawTrackType: 'FORCED_NARRATIVE' }
  const catalogue = [main, cc, forced]
  const url = 'https://subtitle.nflxvideo.net/secondary.xml'
  const player = {
    getCurrentTime: () => 10_000,
    getTextTrack: vi.fn<() => typeof main & { isNoneTrack?: boolean }>(() => main),
    getTextTrackList: () => catalogue,
    setTextTrack: vi.fn(),
    internalTracks: [{ new_track_id: secondary.trackId, ttDownloadables: { 'imsc1.1': { url } } }],
  }
  vi.stubGlobal('netflix', {
    appContext: { state: { playerApp: { getAPI: () => ({
      videoPlayer: { getAllPlayerSessionIds: () => ['session'], getVideoPlayerBySessionId: () => player },
    }) } } },
  })
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  expect(injected('getSecondarySubtitleTracks').secondarySubtitleTracks).toEqual({
    watchId: '123', sessionId: 'session', languages: ['zh-Hant'], primaryLanguage: 'ja', primaryEnabled: true,
    primaryTrackKey: '123:session:main', resolvedLanguage: null, resolvedTrackKey: null,
  })
  const selectedKey = () => injected('getSecondarySubtitleTracks', undefined, [], [], 'zh-Hant').secondarySubtitleTracks?.resolvedTrackKey
  expect(selectedKey()).toBe('123:session:zh-cc')
  catalogue.push(secondary)
  expect(selectedKey()).toBe('123:session:secondary')
  expect(injected('getSecondaryCaptionMetadata', undefined, [], [], 'zh-Hant').captionMetadata)
    .toMatchObject({ key: '123:session:secondary', url })
  expect(injected('getSecondaryCaptionMetadata', undefined, [], [], 'ja')).toMatchObject({ error: 'track' })
  player.getTextTrack.mockReturnValue({ trackId: 'off', bcp47: 'und', isNoneTrack: true })
  expect(injected('getSecondaryCaptionMetadata', undefined, [], [], 'zh-Hant')).toMatchObject({ error: 'track' })
  expect(player.setTextTrack).not.toHaveBeenCalled()
})

it.each([
  ['en', ['en-US', 'en'], 'en'],
  ['en', ['en-US'], 'en-US'],
  ['en-US', ['en-GB', 'en'], 'en'],
  ['en-US', ['en-GB'], null],
  ['zh-Hant', ['zh-Hans', 'zh-TW'], 'zh-TW'],
  ['zh-TW', ['zh-Hans', 'zh-Hant'], 'zh-Hant'],
  ['zh-TW', ['zh-Hans'], null],
  ['ja', ['ja-JP'], null],
] as const)('resolves %s from %j consistently for availability and download', (preference, languages, resolved) => {
  window.history.replaceState(null, '', '/watch/123')
  const main = { trackId: 'main', bcp47: 'ja' }
  const tracks = languages.map(language => ({
    trackId: language, bcp47: language, url: `https://subtitle.nflxvideo.net/${language}.vtt`,
  }))
  const player = {
    getCurrentTime: () => 10_000,
    getTextTrack: () => main,
    getTextTrackList: () => [main, ...tracks],
  }
  vi.stubGlobal('netflix', {
    appContext: { state: { playerApp: { getAPI: () => ({
      videoPlayer: { getAllPlayerSessionIds: () => ['session'], getVideoPlayerBySessionId: () => player },
    }) } } },
  })
  const injected = Function(`return (${executeNetflixPageApi.toString()})`)() as typeof executeNetflixPageApi
  expect(injected('getSecondarySubtitleTracks', undefined, [], [], preference).secondarySubtitleTracks)
    .toMatchObject({ languages, resolvedLanguage: resolved, resolvedTrackKey: resolved ? `123:session:${resolved}` : null })
  const metadata = injected('getSecondaryCaptionMetadata', undefined, [], [], preference)
  if (resolved) expect(metadata.captionMetadata?.key).toBe(`123:session:${resolved}`)
  else expect(metadata.error).toBe('track')
})
