import { useCallback, useEffect, useId, useRef, useState } from 'react'

import {
  NETFLIX_CAPTION_HOST_PERMISSIONS,
  NETFLIX_PAGE_HOST_PERMISSIONS,
} from '@/shared/netflix-caption-permissions'
import { featureId, isFeatureHidden, SECONDARY_SUBTITLE_TARGET } from '@/shared/feature-management'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import type { Locale, ShortcutSettings } from '@/shared/shortcut-types'
import { subscribeSettings } from '@/shared/storage'
import type { useShortcutSettingsForm } from '@/shared/use-shortcut-settings-form'

type SettingsForm = ReturnType<typeof useShortcutSettingsForm>
const setNavigationEnabled = (current: SettingsForm['settings'], enabled: boolean): SettingsForm['settings'] => ({
  ...current,
  subtitleNavigation: { ...current.subtitleNavigation, enabled },
})

function useSubtitlePermission(scope: 'secondary' | 'navigation') {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<'denied' | 'failed' | null>(null)
  const attempt = useRef<symbol | null>(null)
  const cancel = useCallback(() => {
    attempt.current = null
    setPending(false)
    setError(null)
  }, [])

  useEffect(() => {
    const unsubscribe = subscribeSettings(next => {
      // A disable and re-enable from another view may share a React render.
      if (!next.enabled || (scope === 'secondary' && (
        !next.secondarySubtitleLanguage || next.hiddenFeatures.includes(featureId(SECONDARY_SUBTITLE_TARGET))
      ))) cancel()
    })
    return () => {
      attempt.current = null
      unsubscribe()
    }
  }, [cancel, scope])

  const request = async (onGranted: () => void) => {
    if (attempt.current) return
    const token = Symbol()
    attempt.current = token
    setError(null)
    setPending(true)
    try {
      // Firefox requires this request synchronously within the user's gesture.
      const granted = await chrome.permissions.request({
        origins: [...NETFLIX_PAGE_HOST_PERMISSIONS, ...NETFLIX_CAPTION_HOST_PERMISSIONS],
      })
      if (attempt.current !== token) return
      if (granted) onGranted()
      else setError('denied')
    } catch {
      if (attempt.current === token) setError('failed')
    } finally {
      if (attempt.current === token) {
        attempt.current = null
        setPending(false)
      }
    }
  }

  return { pending, error, request, cancel }
}

export type SecondarySubtitleActivation = ReturnType<typeof useSecondarySubtitleActivation>

// Keep the request in the view even when navigation or filtering removes its row.
export function useSecondarySubtitleActivation({
  settings, updateSettings, locale,
}: Pick<SettingsForm, 'settings' | 'updateSettings'> & { locale: Locale }) {
  const { secondarySubtitleLanguage: language, secondarySubtitlesEnabled: enabled } = settings
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const { error, pending, request, cancel } = useSubtitlePermission('secondary')
  const noticeId = useId()
  const notice = settings.enabled && !enabled && (pending ? copy.loading : error && copy.permission)
  const update = (change: (current: ShortcutSettings) => ShortcutSettings) =>
    updateSettings(current => current.enabled && !isFeatureHidden(current, SECONDARY_SUBTITLE_TARGET)
      ? change(current) : current)
  const enable = (selectedLanguage: string) => {
    // Request access during the user gesture and ignore a stale approval after a language change.
    void request(() => update(current => current.secondarySubtitleLanguage === selectedLanguage
      ? { ...current, secondarySubtitlesEnabled: true } : current))
  }
  const changeLanguage = (next: string | null, activate: boolean) => {
    cancel()
    update(current => ({
      ...current,
      secondarySubtitleLanguage: next,
      secondarySubtitlesEnabled: next !== null && current.secondarySubtitlesEnabled,
    }))
    if (next && activate) enable(next)
  }
  const toggle = (show: boolean, onChooseLanguage: () => void) => {
    if (!show) {
      cancel()
      update(current => ({ ...current, secondarySubtitlesEnabled: false }))
    } else if (language) {
      enable(language)
    } else {
      onChooseLanguage()
    }
  }

  return {
    update, pending, request, changeLanguage, cancel, notice, noticeId,
    getSwitchProps: (onChooseLanguage: () => void) => ({
      'aria-label': copy.title,
      'aria-busy': pending,
      'aria-describedby': notice ? noticeId : undefined,
      checked: enabled,
      disabled: !settings.enabled || pending,
      onCheckedChange: (show: boolean) => toggle(show, onChooseLanguage),
    }),
  }
}

export function useSubtitleActivation({
  settings,
  updateSettings,
}: Pick<SettingsForm, 'settings' | 'updateSettings'>) {
  const { pending, error, request, cancel } = useSubtitlePermission('navigation')

  const setGlobalEnabled = (enabled: boolean) => {
    if (!enabled) cancel()
    updateSettings(current => ({ ...current, enabled }))
  }

  const setEnabled = (enabled: boolean) => {
    if (!settings.enabled || pending) return
    if (!enabled) {
      cancel()
      updateSettings(current => setNavigationEnabled(current, false))
      return
    }
    void request(() => updateSettings(current => current.enabled ? setNavigationEnabled(current, true) : current))
  }

  return { pending, error, setEnabled, setGlobalEnabled }
}
