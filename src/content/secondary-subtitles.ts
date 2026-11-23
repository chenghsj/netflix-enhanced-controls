import type { SecondarySubtitleInfo, SecondarySubtitleStatus, SecondarySubtitleTracks } from '@/shared/netflix-api'
import type { SubtitleCue } from '@/shared/netflix-subtitles'
import { DEFAULT_SECONDARY_SUBTITLE_APPEARANCE } from '@/shared/shortcut-settings'
import type { SecondarySubtitleAppearance, SubtitleSize } from '@/shared/shortcut-types'
import { subtitleSizePercent } from '@/shared/subtitle-size-shortcuts'
import { findVideo } from './dom-utils'
import { CaptionDownloadError, fetchCaption } from './netflix-caption-download'
import { sendNetflixApi } from './netflix-api-client'
import { secondarySubtitleCues, secondarySubtitleTextAt } from './secondary-subtitle-cues'

const REFRESH_MS = 1_000
const RETRY_MS = 5_000
const MAX_ATTEMPTS = 3
const renderEvents = ['timeupdate', 'play', 'pause', 'seeking', 'seeked', 'ended'] as const
const nativeSubtitleSelector = '.player-timedtext, .player-timedtext-text-container, .player-timedtext-text, [data-uia="subtitle-text"]'
const subtitleTextSelector = '.player-timedtext-text-container > span, .player-timedtext > span, .player-timedtext-text, [data-uia="subtitle-text"]'
const captionVisibility = { checkOpacity: true, checkVisibilityCSS: true }
const watchId = () => document.location.pathname.match(/^\/watch\/(\d+)(?:\/|$)/)?.[1]

async function readTracks(preferredLanguage: string | null): Promise<SecondarySubtitleTracks | null> {
  const id = watchId()
  if (!id) return null
  const response = await sendNetflixApi('getSecondarySubtitleTracks', undefined, undefined, undefined, preferredLanguage ?? undefined)
  const tracks = response.result?.secondarySubtitleTracks
  return tracks?.watchId === id && id === watchId() ? tracks : null
}

type SecondaryTrackContext = Pick<SecondarySubtitleTracks, 'watchId' | 'sessionId' | 'resolvedLanguage'>

function isSameSecondaryTrack(previous: SecondaryTrackContext | undefined, next: SecondaryTrackContext): boolean {
  return previous?.watchId === next.watchId &&
    previous.sessionId === next.sessionId &&
    previous.resolvedLanguage === next.resolvedLanguage
}

function canDisplaySecondaryTrack(tracks: SecondarySubtitleTracks): boolean {
  return tracks.primaryEnabled && tracks.resolvedLanguage !== null
}

function overlayHost(video: HTMLVideoElement) {
  const host = document.fullscreenElement ?? video.closest('.watch-video, [data-uia="player"]') ?? document.body
  return host?.contains(video) && host !== video ? host : null
}

function containsNativeSubtitle(node: Node): boolean {
  return node instanceof Element && (node.matches(nativeSubtitleSelector) || node.querySelector(nativeSubtitleSelector) !== null)
}

function affectsNativeSubtitle(mutation: MutationRecord): boolean {
  const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement
  if (target?.closest(nativeSubtitleSelector)) return true
  if (mutation.type === 'attributes') return containsNativeSubtitle(mutation.target)
  return Array.from(mutation.addedNodes).some(containsNativeSubtitle) ||
    Array.from(mutation.removedNodes).some(containsNativeSubtitle)
}

function primaryFontSize(caption: HTMLElement, host: Element, hostZoom: number): number | undefined {
  const textNodes = document.createTreeWalker(caption, NodeFilter.SHOW_TEXT)
  for (let node = textNodes.nextNode(); node; node = textNodes.nextNode()) {
    const element = node.parentElement
    if (!element || !node.textContent?.trim() || element.checkVisibility?.(captionVisibility) === false) continue
    // The text can have its own font size. CSS zoom also affects its rendered
    // size, including the zoom applied by the primary subtitle size shortcut.
    const style = getComputedStyle(element)
    const size = Number.parseFloat(style.fontSize)
    if (!Number.isFinite(size) || size <= 0) continue
    if (element.currentCSSZoom) return size * element.currentCSSZoom / hostZoom
    // Older browsers support CSS zoom without exposing its effective value.
    let scale = 1
    for (let ancestor: Element | null = element; ancestor && ancestor !== host; ancestor = ancestor.parentElement) {
      const zoom = (ancestor === element ? style : getComputedStyle(ancestor)).zoom
      const factor = Number.parseFloat(zoom)
      if (factor > 0) scale *= zoom.endsWith('%') ? factor / 100 : factor
    }
    return size * scale
  }
}

function positionOverlay(overlay: HTMLElement, video: HTMLVideoElement, host: Element,
  appearance: SecondarySubtitleAppearance, primaryScale: number, previousFontRatio: number | undefined) {
  const { left, right, top, bottom, width, height } = video.getBoundingClientRect()
  if (!width || !height) return false

  const hostZoom = host.currentCSSZoom || 1
  let visibleCaption: HTMLElement | undefined
  let subtitleTop: number | undefined
  for (const element of host.querySelectorAll<HTMLElement>(subtitleTextSelector)) {
    if (!element.textContent?.trim() ||
      element.checkVisibility?.(captionVisibility) === false) continue
    const rect = element.getBoundingClientRect()
    if (!rect.height || rect.bottom <= top || rect.top >= bottom || rect.left >= right || rect.right <= left) continue
    visibleCaption ??= element
    if (rect.top >= top && rect.bottom > top + height * .5 && rect.bottom <= bottom &&
      (subtitleTop === undefined || rect.top < subtitleTop)) {
      subtitleTop = rect.top
      visibleCaption = element
    }
  }
  const measuredSize = visibleCaption && primaryFontSize(visibleCaption, host, hostZoom)
  // Keep the last measured size during gaps in the primary track. Store it
  // relative to the video height and before the extension's primary scaling.
  const fontRatio = measuredSize ? measuredSize / height / primaryScale : previousFontRatio
  const baseSize = fontRatio === undefined ? Math.min(36, Math.max(15, Math.round(height * .038))) : height * fontRatio
  const size = (measuredSize ?? baseSize * primaryScale) * appearance.sizePercent / 100
  overlay.style.left = (left + width / 2) + 'px'
  overlay.style.maxWidth = Math.min(width * .9, 1050) + 'px'
  overlay.style.fontSize = size + 'px'
  overlay.style.bottom = (window.innerHeight - (subtitleTop == null ? bottom - height * .15 : subtitleTop - size * hostZoom * .35)) + 'px'
  const opacity = appearance.backgroundOpacityPercent / 100
  overlay.style.backgroundColor = opacity ? `rgba(0, 0, 0, ${opacity})` : ''
  overlay.style.padding = opacity ? '.1em .3em' : ''
  if (overlay.parentElement !== host) host.append(overlay)
  return fontRatio
}

export function createSecondarySubtitles() {
  let language: string | null = null
  let video: HTMLVideoElement | null = null
  let overlay: HTMLElement | undefined
  let timer: number | undefined
  let load: AbortController | undefined
  let generation = 0
  let retryAt = 0
  let attempts = 0
  let context: SecondaryTrackContext | undefined
  let cues: SubtitleCue[] = []
  let displayAllowed = false
  let downloadStatus: Exclude<SecondarySubtitleStatus, 'unavailable'> = 'idle'
  let observedHost: Element | null = null
  let appearance = DEFAULT_SECONDARY_SUBTITLE_APPEARANCE
  let primaryScale = 1
  let primaryFontRatio: number | undefined

  const subtitleObserver = new MutationObserver(mutations => {
    // Netflix can mount or move its captions after a video event. Reposition
    // in the mutation callback so both captions use the same layout at paint.
    if (mutations.some(affectsNativeSubtitle)) render()
  })

  const removeOverlay = () => {
    subtitleObserver.disconnect()
    observedHost = null
    overlay?.remove()
  }

  const render = () => {
    const text = displayAllowed && video?.isConnected && !video.seeking && !video.ended && context?.watchId === watchId()
      ? secondarySubtitleTextAt(cues, video.currentTime * 1000)
      : ''
    const host = video && text ? overlayHost(video) : null
    if (!video || !host) {
      removeOverlay()
      return
    }
    if (!overlay) {
      overlay = document.createElement('div')
      overlay.id = 'shortcut-override-secondary-subtitles'
      overlay.dir = 'auto'
      overlay.style.cssText = 'position:fixed;z-index:4;transform:translateX(-50%);width:max-content;box-sizing:border-box;border-radius:.15em;text-align:center;pointer-events:none;user-select:none;color:white;text-shadow:0 1px 3px black,0 0 6px black,0 0 1px black;font:600 20px/1.2 system-ui,sans-serif;white-space:pre-line;overflow-wrap:anywhere'
    }
    const captionLanguage = context?.resolvedLanguage ?? ''
    if (overlay.lang !== captionLanguage) overlay.lang = captionLanguage
    if (overlay.textContent !== text) overlay.textContent = text
    const fontRatio = positionOverlay(overlay, video, host, appearance, primaryScale, primaryFontRatio)
    if (fontRatio === false) {
      removeOverlay()
      return
    }
    primaryFontRatio = fontRatio
    if (observedHost !== host) {
      subtitleObserver.disconnect()
      subtitleObserver.observe(host, {
        attributes: true,
        attributeFilter: ['aria-hidden', 'class', 'data-uia', 'hidden', 'style'],
        characterData: true,
        childList: true,
        subtree: true,
      })
      observedHost = host
    }
  }

  const clearTrack = () => {
    displayAllowed = false
    context = undefined
    cues = []
    primaryFontRatio = undefined
    retryAt = 0
    attempts = 0
    downloadStatus = 'idle'
    removeOverlay()
  }
  const unbindVideo = () => {
    for (const event of renderEvents) video?.removeEventListener(event, render)
    video?.removeEventListener('emptied', restart)
    video = null
  }
  const bindVideo = (next: HTMLVideoElement) => {
    if (video === next) return
    unbindVideo()
    clearTrack()
    video = next
    for (const event of renderEvents) video.addEventListener(event, render)
    video.addEventListener('emptied', restart)
  }

  async function refresh(activeGeneration: number) {
    const active = () => activeGeneration === generation
    const nextVideo = watchId() ? findVideo(document) : null
    if (!nextVideo) {
      clearTrack()
      unbindVideo()
      return
    }
    bindVideo(nextVideo)
    const chosen = language
    const tracks = await readTracks(chosen)
    if (!active()) return
    if (!tracks || !chosen || !nextVideo.isConnected) {
      clearTrack()
      return
    }
    if (!isSameSecondaryTrack(context, tracks)) {
      clearTrack()
      context = tracks
    }
    displayAllowed = canDisplaySecondaryTrack(tracks)
    render()
    if (!displayAllowed || cues.length) return
    if (attempts >= MAX_ATTEMPTS || Date.now() < retryAt) return

    downloadStatus = 'loading'
    const request = new AbortController()
    const isCurrentRequest = () => active() && tracks.watchId === watchId() && nextVideo.isConnected
    load = request
    try {
      const response = await sendNetflixApi('getSecondaryCaptionMetadata', undefined, undefined, undefined, chosen)
      if (!isCurrentRequest()) return
      const metadata = response.result?.captionMetadata
      if (!metadata?.url || metadata.watchId !== tracks.watchId || response.result?.sessionId !== tracks.sessionId) {
        throw new Error('Secondary subtitle document unavailable.')
      }
      const caption = await fetchCaption(metadata.url, metadata.watchId, request.signal)
      if (!isCurrentRequest()) return
      // The primary track and the resolved secondary language can change during download.
      const latest = await readTracks(chosen)
      if (!isCurrentRequest()) return
      if (!latest || !isSameSecondaryTrack(tracks, latest) || !canDisplaySecondaryTrack(latest)) {
        displayAllowed = false
        downloadStatus = 'idle'
        return
      }
      cues = secondarySubtitleCues(caption)
      downloadStatus = 'ready'
      render()
    } catch (error) {
      if (!active()) return
      retryAt = Date.now() + RETRY_MS
      downloadStatus = error instanceof CaptionDownloadError && error.code === 'permission' ? 'permission' : 'failed'
      attempts = downloadStatus === 'permission' ? MAX_ATTEMPTS : attempts + 1
    } finally {
      if (load === request) load = undefined
    }
  }

  const run = (activeGeneration: number) => {
    void refresh(activeGeneration).catch(() => {
      if (generation !== activeGeneration) return
      clearTrack()
      downloadStatus = 'failed'
    }).finally(() => {
      if (generation === activeGeneration) {
        timer = window.setTimeout(() => run(activeGeneration), REFRESH_MS)
      }
    })
  }

  function restart() {
    window.clearTimeout(timer)
    load?.abort()
    generation++
    clearTrack()
    if (language) run(generation)
  }

  return {
    updateAppearance(next: SecondarySubtitleAppearance, primarySize: SubtitleSize) {
      const scale = subtitleSizePercent(primarySize) / 100
      if (appearance.sizePercent === next.sizePercent && appearance.backgroundOpacityPercent === next.backgroundOpacityPercent &&
        primaryScale === scale) return
      appearance = next
      primaryScale = scale
      render()
    },
    updateLanguage(next: string | null) {
      if (next === language) return
      language = next
      if (next) {
        window.addEventListener('resize', render)
        document.addEventListener('fullscreenchange', render)
      } else {
        window.removeEventListener('resize', render)
        document.removeEventListener('fullscreenchange', render)
        unbindVideo()
      }
      restart()
    },
    async readInfo(retry: boolean): Promise<SecondarySubtitleInfo | null> {
      if (retry && language && downloadStatus !== 'loading') restart()
      const preferredLanguage = language
      const tracks = await readTracks(preferredLanguage)
      if (!tracks) return null
      let status: SecondarySubtitleStatus = 'idle'
      if (preferredLanguage && !canDisplaySecondaryTrack(tracks)) {
        status = 'unavailable'
      } else if (preferredLanguage === language && isSameSecondaryTrack(context, tracks)) {
        status = downloadStatus
      }
      return { ...tracks, preferredLanguage, status }
    },
  }
}
