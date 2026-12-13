import type { SecondarySubtitleInfo, SecondarySubtitleStatus, SecondarySubtitleTracks } from '@/shared/netflix-api'
import type { SubtitleCue } from '@/shared/netflix-subtitles'
import { DEFAULT_SECONDARY_SUBTITLE_APPEARANCE } from '@/shared/shortcut-settings'
import type { SecondarySubtitleAppearance, SubtitleSize } from '@/shared/shortcut-types'
import { subtitleSizePercent } from '@/shared/subtitle-size-shortcuts'
import { findVideo } from './dom-utils'
import { CaptionDownloadError, fetchCaption } from './netflix-caption-download'
import { sendNetflixApi } from './netflix-api-client'
import { isPipDocument } from './pip/pip-document'
import { getContainedVideoRect, PIP_SUBTITLE_ID, repositionPipSubtitleBackground } from './pip/pip-subtitle-mirror'
import { pairSecondarySubtitleCues, secondarySubtitleAt, secondarySubtitleCues } from './secondary-subtitle-cues'

const REFRESH_MS = 1_000
const RETRY_MS = 5_000
const MAX_ATTEMPTS = 3
const renderEvents = ['timeupdate', 'playing', 'play', 'pause', 'waiting', 'ratechange', 'seeking', 'seeked', 'ended'] as const
// The PiP mirror can clone subtitle sources with different class names.
const nativeSubtitleSelector = `.player-timedtext, .player-timedtext-text-container, .player-timedtext-text, [data-uia="subtitle-text"], #${PIP_SUBTITLE_ID}`
const captionVisibility = { checkOpacity: true, checkVisibilityCSS: true }
const watchId = () => document.location.pathname.match(/^\/watch\/(\d+)(?:\/|$)/)?.[1]

async function readTracks(preferredLanguage: string | null): Promise<SecondarySubtitleTracks | null> {
  const id = watchId()
  if (!id) return null
  const response = await sendNetflixApi('getSecondarySubtitleTracks', undefined, undefined, undefined, preferredLanguage ?? undefined)
  const tracks = response.result?.secondarySubtitleTracks
  return tracks?.watchId === id && id === watchId() ? tracks : null
}

type SecondaryTrackContext = Pick<SecondarySubtitleTracks, 'watchId' | 'sessionId' | 'resolvedLanguage' | 'resolvedTrackKey'>

function isSameSecondaryTrack(previous: SecondaryTrackContext | undefined, next: SecondaryTrackContext): boolean {
  return previous?.watchId === next.watchId &&
    previous.sessionId === next.sessionId &&
    previous.resolvedLanguage === next.resolvedLanguage && previous.resolvedTrackKey === next.resolvedTrackKey
}

function canDisplaySecondaryTrack(tracks: SecondarySubtitleTracks): boolean {
  return tracks.primaryEnabled && tracks.resolvedLanguage !== null && tracks.resolvedTrackKey != null
}

function overlayHost(video: HTMLVideoElement) {
  const doc = video.ownerDocument
  if (isPipDocument(doc)) return video.parentElement
  const host = doc.fullscreenElement ?? video.closest('.watch-video, [data-uia="player"]') ?? doc.body
  return host?.contains(video) && host !== video ? host : null
}

function isElement(node: Node): node is Element {
  return node.nodeType === Node.ELEMENT_NODE
}

function containsNativeSubtitle(node: Node): boolean {
  return isElement(node) && (node.matches(nativeSubtitleSelector) || node.querySelector(nativeSubtitleSelector) !== null)
}

function affectsNativeSubtitle(mutation: MutationRecord): boolean {
  const target = isElement(mutation.target) ? mutation.target : mutation.target.parentElement
  if (target?.closest(nativeSubtitleSelector)) return true
  if (mutation.type === 'attributes') return containsNativeSubtitle(mutation.target)
  return Array.from(mutation.addedNodes).some(containsNativeSubtitle) ||
    Array.from(mutation.removedNodes).some(containsNativeSubtitle)
}

function effectiveZoom(element: Element): number {
  if (element.currentCSSZoom) return element.currentCSSZoom
  // Older browsers support CSS zoom without exposing its effective value.
  const view = element.ownerDocument.defaultView!
  let scale = 1
  for (let ancestor: Element | null = element; ancestor; ancestor = ancestor.parentElement) {
    const zoom = view.getComputedStyle(ancestor).zoom
    const factor = Number.parseFloat(zoom)
    if (factor > 0) scale *= zoom.endsWith('%') ? factor / 100 : factor
  }
  return scale
}

function primaryFontSize(element: HTMLElement, hostZoom: number): number | undefined {
  const size = Number.parseFloat(element.ownerDocument.defaultView!.getComputedStyle(element).fontSize)
  if (Number.isFinite(size) && size > 0) return size * effectiveZoom(element) / hostZoom
}

function measurePrimaryCaption(host: Element, left: number, top: number, right: number, bottom: number) {
  const doc = host.ownerDocument
  const captionBounds = () => ({
    subtitleTop: Infinity, subtitleBottom: -Infinity, bodyTop: Infinity, bodyText: undefined as HTMLElement | undefined,
    lines: new Set<HTMLElement>(), textElements: new Set<HTMLElement>(), text: '',
  })
  const upper = captionBounds()
  const lower = captionBounds()
  const range = doc.createRange()
  for (const caption of host.querySelectorAll<HTMLElement>(nativeSubtitleSelector)) {
    if (caption.parentElement?.closest(nativeSubtitleSelector)) continue
    // The container can fill the entire player or hold several positioned lines.
    const nodes = doc.createTreeWalker(caption, NodeFilter.SHOW_TEXT)
    for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
      const element = node.parentElement
      if (!element || !node.textContent?.trim() || element.checkVisibility?.(captionVisibility) === false) continue
      range.selectNodeContents(node)
      const rect = range.getBoundingClientRect?.() ?? element.closest(nativeSubtitleSelector)!.getBoundingClientRect()
      if (!rect.height || rect.bottom <= top || rect.top >= bottom || rect.left >= right || rect.right <= left) continue
      const ruby = element.closest('ruby')?.getBoundingClientRect()
      const groupBottom = ruby?.height ? ruby.bottom : rect.bottom
      const group = groupBottom > (top + bottom) / 2 ? lower : upper
      // Ruby annotations extend the line's bounds but use a smaller font than the dialogue.
      if (!element.closest('rt, rtc, rp')) {
        group.text += node.textContent
        if (rect.top < group.bodyTop) {
          group.bodyTop = rect.top
          group.bodyText = element
        }
      }
      group.subtitleTop = Math.min(group.subtitleTop, rect.top)
      group.subtitleBottom = Math.max(group.subtitleBottom, rect.bottom)
      const line = element.closest<HTMLElement>('.player-timedtext-text-container') ??
        element.closest<HTMLElement>('.player-timedtext-text, [data-uia="subtitle-text"]') ?? element
      group.lines.add(line)
      group.textElements.add(element)
    }
  }
  // A title can have a sign at the top as well as dialogue at the bottom.
  const hasLowerText = lower.textElements.size > 0
  const mixed = upper.textElements.size > 0 && hasLowerText
  if (mixed) {
    const upperText = [...upper.textElements]
    const containsSign = (element: HTMLElement) => upperText.some(text => element.contains(text))
    for (const line of [...lower.lines]) {
      if (!containsSign(line)) continue
      lower.lines.delete(line)
      for (const text of lower.textElements) {
        if (line.contains(text) && !containsSign(text)) lower.lines.add(text)
      }
    }
  }
  const texts = [upper.text, lower.text].filter(Boolean)
  return { ...(hasLowerText ? lower : upper), lower: hasLowerText, mixed, texts }
}

function measureSubtitles(video: HTMLVideoElement, host: Element) {
  const videoRect = video.getBoundingClientRect()
  const pip = isPipDocument(video.ownerDocument)
  const { left, top, width, height } = pip && video.parentElement && videoRect.width && videoRect.height
    ? getContainedVideoRect(video.parentElement, video, videoRect.width, videoRect.height) : videoRect
  const bottom = top + height
  const primary = measurePrimaryCaption(host, left, top, left + width, bottom)
  return { left, top, width, height, bottom, pip, primary }
}

function positionOverlay(overlay: HTMLElement, host: Element, layout: ReturnType<typeof measureSubtitles>,
  appearance: SecondarySubtitleAppearance, primaryScale: number, previousFontRatio: number | undefined, restoreLayout: (() => void)[]) {
  const doc = host.ownerDocument
  const view = doc.defaultView
  const { left, top, width, height, bottom, pip, primary } = layout
  if (!view || !width || !height) return false
  const hostZoom = effectiveZoom(host)
  const { bodyText, subtitleTop, subtitleBottom, lines, lower, mixed } = primary
  // PiP scales the entire mirrored subtitle frame to the contained video.
  const mirrorFrame = pip ? doc.querySelector<HTMLElement>(`#${PIP_SUBTITLE_ID} > div`) : null
  const frameScale = mirrorFrame?.offsetWidth ? mirrorFrame.getBoundingClientRect().width / mirrorFrame.offsetWidth : 1
  const fontSize = bodyText && primaryFontSize(bodyText, hostZoom)
  const measuredSize = fontSize && fontSize * frameScale
  // Keep the last measured size during gaps in the primary track. Store it
  // relative to the video height and before the extension's primary scaling.
  const fontRatio = measuredSize ? measuredSize / height / primaryScale : previousFontRatio
  const baseSize = fontRatio === undefined ? Math.min(36, Math.max(15, Math.round(height * .038))) : height * fontRatio
  const size = (measuredSize ?? baseSize * primaryScale) * appearance.sizePercent / 100
  overlay.style.left = (left + width / 2) + 'px'
  overlay.style.maxWidth = Math.min(width * .9, 1050) + 'px'
  overlay.style.fontSize = size + 'px'
  const opacity = appearance.backgroundOpacityPercent / 100
  overlay.style.backgroundColor = opacity ? `rgba(0, 0, 0, ${opacity})` : ''
  overlay.style.padding = opacity ? '.1em .3em' : ''
  if (overlay.parentElement !== host) host.append(overlay)
  let overlayBottom = bottom - height * .15
  if (Number.isFinite(subtitleTop)) {
    const overlayHeight = overlay.getBoundingClientRect().height
    const gap = size * hostZoom * .35
    let shift: number
    if (appearance.position === 'below') {
      // Keep bottom dialogue above Netflix's controls by stacking upwards from
      // its original baseline. Top-positioned dialogue can grow downwards.
      const preferredBottom = lower && lines.size ? subtitleBottom : subtitleBottom + gap + overlayHeight
      overlayBottom = Math.min(bottom, Math.max(preferredBottom, top + subtitleBottom - subtitleTop + gap + overlayHeight))
      shift = Math.min(0, overlayBottom - overlayHeight - gap - subtitleBottom)
    } else {
      overlayBottom = Math.max(top + overlayHeight, subtitleTop - gap)
      shift = Math.max(0, overlayBottom + gap - subtitleTop)
    }
    if (shift) {
      // Offset only the primary text participating in this stack. Cancelling
      // the effect restores Netflix's live styles without overwriting edits.
      const mirror = mirrorFrame?.parentElement
      const targets = mirror && !mixed ? new Set([mirror]) : lines
      for (const element of targets) {
        let parent = element.parentElement
        while (parent && !targets.has(parent)) parent = parent.parentElement
        if (parent) continue
        const offset = shift / effectiveZoom(element) / (mirrorFrame?.contains(element) && mirrorFrame !== element ? frameScale : 1)
        const style = view.getComputedStyle(element)
        const keyframe: Keyframe = style.display === 'inline'
          ? { position: 'relative', top: `calc(${style.position === 'relative' && style.top !== 'auto' ? style.top : '0px'} + ${offset}px)` }
          : { translate: `0 ${offset}px`, composite: 'add' }
        const animation = element.animate([keyframe, keyframe], { duration: 0, fill: 'both' })
        restoreLayout.push(() => animation.cancel())
      }
      if (mirrorFrame && mixed) {
        const restore = repositionPipSubtitleBackground(mirrorFrame, frameScale)
        if (restore) restoreLayout.push(restore)
      }
    }
  }
  overlay.style.bottom = (view.innerHeight - overlayBottom) + 'px'
  return fontRatio
}

export function createSecondarySubtitles(getPlaybackVideo = () => findVideo(document)) {
  let language: string | null = null
  let video: HTMLVideoElement | null = null
  let overlay: HTMLElement | undefined
  let timer: number | undefined
  let load: AbortController | undefined
  let generation = 0
  let retryAt = 0
  let attempts = 0
  let context: SecondaryTrackContext | undefined
  let originalCues: SubtitleCue[] = []
  let paired: ReturnType<typeof pairSecondarySubtitleCues> | undefined
  let alignment: { key: string; request: AbortController; attempts: number; retryAt: number; awaitingFirstLoad: boolean } | undefined
  let cancelCueTimer: (() => void) | undefined
  let displayAllowed = false
  let downloadStatus: Exclude<SecondarySubtitleStatus, 'unavailable'> = 'idle'
  let observedHost: Element | null = null
  let appearance = DEFAULT_SECONDARY_SUBTITLE_APPEARANCE
  let primaryScale = 1
  let pipPrimaryScale = 1
  let primaryFontRatio: number | undefined
  const restoreLayout: (() => void)[] = []

  const restorePrimaryPosition = () => {
    for (const restore of restoreLayout) restore()
    restoreLayout.length = 0
  }

  const subtitleObserver = new MutationObserver(mutations => {
    // Netflix can change lines between video events. Update the translation
    // and its position in this callback, before the same frame is painted.
    if (video?.ownerDocument !== observedHost?.ownerDocument || mutations.some(affectsNativeSubtitle)) render()
  })

  const stopObservingHost = () => {
    subtitleObserver.disconnect()
    const view = observedHost?.ownerDocument.defaultView
    if (view && view !== window) view.removeEventListener('resize', render)
    observedHost = null
  }
  const removeOverlay = () => {
    restorePrimaryPosition()
    cancelCueTimer?.()
    cancelCueTimer = undefined
    stopObservingHost()
    overlay?.remove()
  }

  const observeHost = (host: Element) => {
    if (observedHost === host) return
    stopObservingHost()
    const view = host.ownerDocument.defaultView
    if (view && view !== window) view.addEventListener('resize', render)
    subtitleObserver.observe(host, {
      attributes: true,
      attributeFilter: ['aria-hidden', 'class', 'data-uia', 'hidden', 'style'],
      characterData: true,
      childList: true,
      subtree: true,
    })
    observedHost = host
  }

  const render = () => {
    // Measure the native cue in its original position on every layout change.
    restorePrimaryPosition()
    const host = displayAllowed && originalCues.length && video?.isConnected && !video.seeking && !video.ended && context?.watchId === watchId()
      ? overlayHost(video) : null
    if (!video || !host) {
      removeOverlay()
      return
    }
    observeHost(host)
    const playback = video
    let layout: ReturnType<typeof measureSubtitles> | undefined
    const measure = () => layout ??= measureSubtitles(playback, host)
    const currentMs = video.currentTime * 1000
    const { text, nextChangeMs } = secondarySubtitleAt(
      paired?.cues ?? originalCues, currentMs, () => measure().primary.texts, paired?.primaryTexts,
    )
    cancelCueTimer?.()
    cancelCueTimer = undefined
    const view = host.ownerDocument.defaultView
    if (view && !video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA && video.playbackRate > 0 && Number.isFinite(nextChangeMs)) {
      const delay = Math.max(16, (nextChangeMs - currentMs) / video.playbackRate)
      const id = view.setTimeout(render, delay)
      cancelCueTimer = () => view.clearTimeout(id)
    }
    // Don't flash an early cue before we know whether it belongs to the next
    // primary line. Once a download fails, keep independent cues during retries.
    if (!text || (alignment?.awaitingFirstLoad && !measure().primary.texts.length)) {
      overlay?.remove()
      return
    }
    if (!overlay) {
      overlay = video.ownerDocument.createElement('div')
      overlay.id = 'shortcut-override-secondary-subtitles'
      overlay.dir = 'auto'
      overlay.style.cssText = 'position:fixed;z-index:4;transform:translateX(-50%);width:max-content;box-sizing:border-box;border-radius:.15em;text-align:center;pointer-events:none;user-select:none;color:white;text-shadow:0 1px 3px black,0 0 6px black,0 0 1px black;font:600 20px/1.2 system-ui,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere'
    }
    const captionLanguage = context?.resolvedLanguage ?? ''
    if (overlay.lang !== captionLanguage) overlay.lang = captionLanguage
    if (overlay.textContent !== text) overlay.textContent = text
    if (overlay.ownerDocument !== host.ownerDocument) primaryFontRatio = undefined
    const scale = isPipDocument(video.ownerDocument) ? pipPrimaryScale : primaryScale
    const fontRatio = positionOverlay(overlay, host, measure(), appearance, scale, primaryFontRatio, restoreLayout)
    if (fontRatio === false) {
      overlay.remove()
      return
    }
    primaryFontRatio = fontRatio
  }

  const resetAlignment = () => {
    alignment?.request.abort()
    alignment = undefined
    paired = undefined
  }

  async function alignToPrimary(tracks: SecondarySubtitleTracks) {
    const key = tracks.primaryTrackKey
    const previous = alignment?.key === key ? alignment : undefined
    if (previous && (previous.attempts >= MAX_ATTEMPTS || Date.now() < previous.retryAt)) return
    resetAlignment()
    if (!key || !originalCues.length) return
    const request = new AbortController()
    const attempt = { key, request, attempts: (previous?.attempts ?? 0) + 1, retryAt: Infinity, awaitingFirstLoad: !previous }
    alignment = attempt
    try {
      const { result } = await sendNetflixApi('getCaptionMetadata')
      const metadata = result?.captionMetadata
      if (request.signal.aborted) return
      if (!metadata?.url || metadata.key !== key || metadata.watchId !== tracks.watchId || result?.sessionId !== tracks.sessionId) {
        attempt.retryAt = Date.now() + RETRY_MS
        return
      }
      const body = await fetchCaption(metadata.url, metadata.watchId, request.signal)
      if (request.signal.aborted || watchId() !== tracks.watchId) return
      const latest = await readTracks(language)
      if (request.signal.aborted || latest?.primaryTrackKey !== key || !isSameSecondaryTrack(tracks, latest) || !canDisplaySecondaryTrack(latest)) {
        attempt.retryAt = Date.now() + RETRY_MS
        return
      }
      paired = pairSecondarySubtitleCues(originalCues, secondarySubtitleCues(body))
    } catch {
      // Keep displaying the secondary track when the primary document is unavailable.
      attempt.retryAt = Date.now() + RETRY_MS
    } finally {
      if (alignment === attempt) {
        attempt.awaitingFirstLoad = false
        render()
      }
    }
  }

  const clearTrack = () => {
    displayAllowed = false
    context = undefined
    originalCues = []
    resetAlignment()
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
    const nextVideo = watchId() ? getPlaybackVideo() : null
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
    if (!displayAllowed) resetAlignment()
    else if (originalCues.length) void alignToPrimary(tracks)
    render()
    if (!displayAllowed || originalCues.length) return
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
      if (metadata.key !== tracks.resolvedTrackKey) {
        downloadStatus = 'idle'
        return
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
      originalCues = secondarySubtitleCues(caption)
      downloadStatus = 'ready'
      void alignToPrimary(latest)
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
    updateAppearance(next: SecondarySubtitleAppearance, primarySize: SubtitleSize, pipSize: SubtitleSize = primarySize) {
      const scale = subtitleSizePercent(primarySize) / 100
      const pipScale = subtitleSizePercent(pipSize) / 100
      if (appearance.position === next.position && appearance.sizePercent === next.sizePercent && appearance.backgroundOpacityPercent === next.backgroundOpacityPercent &&
        primaryScale === scale && pipPrimaryScale === pipScale) return
      appearance = next
      primaryScale = scale
      pipPrimaryScale = pipScale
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
