import { useEffect, useState } from 'react'
import { Button } from '@/components/app-ui/button'
import { Label } from '@/components/app-ui/label'
import { LanguagePicker } from '@/components/language-picker'
import { getCopy } from '@/shared/i18n'
import { SECONDARY_SUBTITLE_TRACKS_MESSAGE, type SecondarySubtitleInfo } from '@/shared/netflix-api'
import { NETFLIX_CAPTION_HOST_PERMISSIONS, NETFLIX_PAGE_HOST_PERMISSIONS } from '@/shared/netflix-caption-permissions'
import type { Locale } from '@/shared/shortcut-types'
import { getSubtitleLanguageLabel, getSubtitleLanguageOptions } from '@/shared/subtitle-language-catalog'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'

type Props = {
  tabId: number
  locale: Locale
  language: string | null
  onChange(language: string | null): void
}

const requestInfo = (tabId: number, retry = false): Promise<SecondarySubtitleInfo | null> =>
  new Promise(resolve => {
    chrome.tabs.sendMessage(tabId, { type: SECONDARY_SUBTITLE_TRACKS_MESSAGE, retry }, info => {
      if (chrome.runtime.lastError || !Array.isArray(info?.languages)) resolve(null)
      else resolve(info)
    })
  })

export function SecondarySubtitlesSelect({ tabId, locale, language, onChange }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [info, setInfo] = useState<SecondarySubtitleInfo | null | undefined>(undefined)
  const [permissionError, setPermissionError] = useState(false)
  const [pending, setPending] = useState(false)
  useEffect(() => {
    let active = true
    let timer: number
    const refresh = async () => {
      const result = await requestInfo(tabId).catch(() => null)
      if (!active) return
      setInfo(result)
      timer = window.setTimeout(refresh, 1500)
    }
    void refresh()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [tabId])

  const choose = async (next: string | null) => {
    setPermissionError(false)
    if (!next) {
      onChange(null)
      return
    }
    setPending(true)
    try {
      const granted = await chrome.permissions.request({
        origins: [...NETFLIX_PAGE_HOST_PERMISSIONS, ...NETFLIX_CAPTION_HOST_PERMISSIONS],
      })
      if (!granted) {
        setPermissionError(true)
        return
      }
      onChange(next)
      if (next === language) setInfo(await requestInfo(tabId, true).catch(() => null))
    } catch {
      setPermissionError(true)
    } finally {
      setPending(false)
    }
  }

  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const languageCopy = getCopy(locale).subtitleFavorites
  const choices = getSubtitleLanguageOptions(locale, info?.languages ?? [])
  const includesLanguage = language ? choices.some(choice => choice.value === language) : false
  const selectedTrackInfo = info?.preferredLanguage === language ? info : undefined
  const hasMatch = includesLanguage || Boolean(selectedTrackInfo?.resolvedLanguage)
  const selectedLabel = language ? getSubtitleLanguageLabel(language, locale) : copy.off
  const options = [{ value: '', label: copy.off }, ...choices]
  if (language && !includesLanguage) options.push({ value: language, label: selectedLabel })
  const status = selectedTrackInfo?.status
  const retry = Boolean(language && (status === 'failed' || status === 'permission'))
  let message: string | undefined
  if (permissionError || status === 'permission') message = copy.permission
  else if (info === undefined || status === 'loading' || pending) message = copy.loading
  else if (info === null || status === 'failed') message = copy.failed
  else if (language && language === info.primaryLanguage) message = copy.duplicate
  else if (language && !hasMatch) message = copy.unavailable
  else if (language && !info.primaryEnabled) message = copy.enablePrimary
  else if (!choices.length) message = copy.noTracks

  return <div className="flex flex-col gap-2 rounded-[var(--ui-control-radius)] border border-border bg-card p-3">
    <Label htmlFor="secondary-subtitle-language" className="text-sm">{copy.label}</Label>
    <LanguagePicker id="secondary-subtitle-language" label={copy.label} value={[language ?? '']}
      descriptionId={message ? 'secondary-subtitle-status' : undefined}
      selection="single" selectionLabel={selectedLabel} placeholder={copy.off}
      open={pickerOpen} onOpenChange={setPickerOpen} options={options}
      search={{ placeholder: languageCopy.search, empty: languageCopy.noResults }}
      disabled={pending || (!language && !choices.length)} className="min-h-11 w-full"
      onChange={(_, option) => void choose(option.value || null)} />
    {message && <p id="secondary-subtitle-status" role="status" className="text-xs leading-relaxed text-muted-foreground">{message}</p>}
    {retry && <Button type="button" variant="outline" className="min-h-11 self-start" disabled={pending}
      onClick={() => void choose(language)}>{copy.retry}</Button>}
  </div>
}
