import { CaptionPermissionError, fetchNetflixCaptionText } from './netflix-caption-fetch'
import {
  NETFLIX_API_MESSAGE_TYPE,
  isNetflixApiAction,
  type NetflixApiAction,
  type NetflixApiMessage,
} from '@/shared/netflix-api'
import { executeNetflixPageApi } from '@/shared/netflix-page-api-executor'
import { NETFLIX_CAPTION_ACCESS_MESSAGE, NETFLIX_CAPTION_HOST_PERMISSIONS } from '@/shared/netflix-caption-permissions'
import { normalizeSubtitleFavorites } from '@/shared/subtitle-favorites'
import { normalizeAudioFavorites } from '@/shared/audio-favorites'
import { requestPlaybackFocusRestoration } from '@/background/playback-focus-restoration'
import { isPlaybackFocusRestorationRequest } from '@/shared/playback-focus-restoration'
import { registerFeatureAnnouncements } from '@/background/feature-announcements'
import { registerActionIcon } from '@/background/action-icon'
import { registerSettingsMigration } from '@/background/settings-migration'

registerSettingsMigration()
registerFeatureAnnouncements()
registerActionIcon()

chrome.action?.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage()
})

// Chrome rejects the whole injection when any argument is undefined. Omit missing
// trailing arguments and use null for a missing value before later ones.
const executorArguments = (action: NetflixApiAction, message: Partial<NetflixApiMessage>): Parameters<typeof executeNetflixPageApi> => {
  const value = message.value ?? null
  if (action === 'cycleSubtitleTrack') return [action, value, normalizeSubtitleFavorites(message.subtitleFavorites)]
  if (action === 'cycleAudioTrack') return [action, value, [], normalizeAudioFavorites(message.audioFavorites)]
  if (action === 'getSecondaryCaptionMetadata' || action === 'getSecondarySubtitleTracks') {
    const language = normalizeSubtitleFavorites([{ language: message.secondarySubtitleLanguage }])[0]?.language
    return language === undefined ? [action] : [action, null, [], [], language]
  }
  return value === null ? [action] : [action, value]
}

// Chrome throws invalid injections synchronously. Async turns that into a
// rejection, so the sender always receives a response.
const executeInPage = async (tabId: number, action: NetflixApiAction, message: Partial<NetflixApiMessage>) =>
  chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: executeNetflixPageApi,
    args: executorArguments(action, message),
  })

chrome.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
  if (isPlaybackFocusRestorationRequest(message)) {
    void requestPlaybackFocusRestoration({
      tabId: message.tabId,
      windowId: message.windowId,
    }).catch(() => undefined)
    return false
  }

  if (message && typeof message === 'object' && 'type' in message && message.type === NETFLIX_CAPTION_ACCESS_MESSAGE) {
    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || typeof sender.tab?.id !== 'number') return false
    void chrome.permissions.contains({ origins: [...NETFLIX_CAPTION_HOST_PERMISSIONS] })
      .then(sendResponse, () => sendResponse(false))
    return true
  }

  if (message && typeof message === 'object' && 'type' in message && message.type === 'FETCH_NETFLIX_CAPTION') {
    const request = message as { url?: unknown; watchId?: unknown }
    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || typeof sender.tab?.id !== 'number' || typeof request.url !== 'string' || typeof request.watchId !== 'string') return false
    const { url, watchId } = request
    void chrome.tabs.get(sender.tab.id).then(tab => {
      const current = new URL(tab.url ?? '')
      const origin = new URL(sender.url ?? sender.origin ?? '')
      if (current.protocol !== 'https:' || !['netflix.com', 'www.netflix.com'].includes(current.hostname) || origin.origin !== current.origin || current.pathname.match(/^\/watch\/(\d+)/)?.[1] !== watchId) throw new Error('Video changed')
      return fetchNetflixCaptionText(url)
    }).then(text => sendResponse({ text })).catch(error => {
      // Keep diagnostic codes, never signed delivery URLs or response bodies.
      const reason = error instanceof Error ? error.message : ''
      const status = reason.match(/HTTP (\d{3})/)?.[1]
      const code = error instanceof CaptionPermissionError ? error.code : status ? `CAPTION_HTTP_${status}` : reason.includes('timed out') ? 'CAPTION_TIMEOUT' : reason.includes('rejected') ? 'CAPTION_URL_REJECTED' : reason.includes('Video changed') ? 'VIDEO_CHANGED' : reason.includes('size limit') || reason.includes('2 MB') ? 'CAPTION_TOO_LARGE' : reason.includes('redirect') ? 'CAPTION_REDIRECT' : reason.includes('empty subtitle') ? 'CAPTION_EMPTY' : reason.includes('unexpected address') ? 'CAPTION_UNEXPECTED_URL' : reason.includes('readable subtitle') ? 'CAPTION_UNREADABLE' : 'CAPTION_NETWORK'
      sendResponse({ error: true, code })
    })
    return true
  }

  const apiMessage = message as Partial<NetflixApiMessage>
  if (
    apiMessage.type !== NETFLIX_API_MESSAGE_TYPE ||
    !isNetflixApiAction(apiMessage.action)
  ) {
    return false
  }

  const tabId = sender.tab?.id
  if (typeof tabId !== 'number') {
    sendResponse({ success: false, error: 'No sender tab ID.' })
    return false
  }

  void executeInPage(tabId, apiMessage.action, apiMessage)
    .then(injectionResults => sendResponse({ success: true, result: injectionResults[0]?.result }))
    .catch(error =>
      sendResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Unable to execute Netflix API.',
      })
    )

  return true
})
