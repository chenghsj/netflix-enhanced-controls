import { useEffect, useId, useState, type ReactNode } from 'react'
import { ChevronsUpDownIcon } from 'lucide-react'
import { Label } from '@/components/app-ui/label'
import { Button } from '@/components/app-ui/button'
import { Switch } from '@/components/app-ui/switch'
import { SecondarySubtitleFields } from '@/components/secondary-subtitle-fields'
import { ChoiceCombobox } from '@/components/choice-combobox'
import { SECONDARY_SUBTITLE_TRACKS_MESSAGE, type SecondarySubtitleInfo } from '@/shared/netflix-api'
import { getCopy } from '@/shared/i18n'
import type { SecondarySubtitleActivation } from '@/shared/use-subtitle-activation'
import type { Locale, ShortcutSettings } from '@/shared/shortcut-types'
import { getSecondarySubtitleLanguageOptions, getSubtitleLanguageName, SECONDARY_SUBTITLE_OFF } from '@/shared/subtitle-language-catalog'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import { PopupShortcutGroup } from './popup-shortcut-group'

type GroupProps = {
  settings: ShortcutSettings
  activation: SecondarySubtitleActivation
  tabId?: number
  locale: Locale
  open: boolean
  disabled: boolean
  onOpenChange(open: boolean): void
  children: ReactNode
}

const requestInfo = (tabId: number, retry = false): Promise<SecondarySubtitleInfo | null> =>
  new Promise(resolve => {
    chrome.tabs.sendMessage(tabId, { type: SECONDARY_SUBTITLE_TRACKS_MESSAGE, retry }, info => {
      if (chrome.runtime.lastError || !Array.isArray(info?.languages)) resolve(null)
      else resolve(info)
    })
  })

export function PopupSecondarySubtitles({ settings, activation, locale, tabId, children, ...disclosure }: GroupProps) {
  const { secondarySubtitleLanguage: language, secondarySubtitlesEnabled: enabled } = settings
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const [picker, setPicker] = useState<'edit' | 'enable' | null>(null)
  const { getSwitchProps, notice, noticeId, update, pending, request, changeLanguage } = activation
  const switchProps = getSwitchProps(() => {
    disclosure.onOpenChange(true)
    setPicker('enable')
  })

  const retry = () => {
    if (enabled && tabId !== undefined) void request(() => { void requestInfo(tabId, true).catch(() => null) })
  }

  return <PopupShortcutGroup label={copy.title} {...disclosure} scrollOnOpen
    value={!disclosure.open && settings.enabled && language &&
      <span className="max-w-[55%] truncate text-muted-foreground">{getSubtitleLanguageName(language, locale)}</span>}
    control={<Switch {...switchProps} aria-haspopup={language ? undefined : 'dialog'} />}
    notice={notice && <p id={noticeId} role="status" className="px-2 py-1 text-xs leading-relaxed text-muted-foreground">{notice}</p>}>
    {disclosure.open && settings.enabled && <div className="py-2 ps-8 pe-2">
      <SecondarySubtitleFields popup locale={locale} value={settings.secondarySubtitleAppearance}
        languageField={<SecondarySubtitlesSelect key={tabId ?? 'catalog'} tabId={tabId} locale={locale}
          language={language} enabled={enabled} pending={pending}
          open={picker !== null} onOpenChange={open => setPicker(open ? 'edit' : null)}
          onChange={next => changeLanguage(next, picker === 'enable')} onRetry={retry} />}
        onChange={patch => update(current => ({
          ...current, secondarySubtitleAppearance: { ...current.secondarySubtitleAppearance, ...patch },
        }))} />
    </div>}
    {children}
  </PopupShortcutGroup>
}

type SelectProps = {
  tabId?: number
  locale: Locale
  language: string | null
  enabled: boolean
  pending?: boolean
  open?: boolean
  onOpenChange?(open: boolean): void
  onChange(language: string | null): void
  onRetry?(): void
}

export function SecondarySubtitlesSelect({ tabId, locale, language, enabled, pending, open, onOpenChange, onChange, onRetry }: SelectProps) {
  const pickerId = useId()
  const languageId = useId()
  const statusId = useId()
  const [info, setInfo] = useState<SecondarySubtitleInfo | null | undefined>(undefined)
  useEffect(() => {
    if (tabId === undefined) return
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

  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const languageCopy = getCopy(locale).subtitleFavorites
  const useCatalog = tabId === undefined || info === null
  const { options, includesLanguage, hasTracks } = getSecondarySubtitleLanguageOptions(
    locale, language, copy.off, useCatalog ? undefined : info?.languages ?? [],
  )
  const selectedTrackInfo = enabled && info?.preferredLanguage === language ? info : undefined
  const hasMatch = includesLanguage || Boolean(selectedTrackInfo?.resolvedLanguage)
  const status = selectedTrackInfo?.status
  const retry = status === 'failed' || status === 'permission'
  let message: string | undefined
  if (status === 'permission') message = copy.permission
  else if ((tabId !== undefined && info === undefined) || status === 'loading') message = copy.loading
  else if (info === null) message = copy.catalogFallback
  else if (status === 'failed') message = copy.failed
  else if (enabled && language && language === info?.primaryLanguage) message = copy.duplicate
  else if (enabled && info && language && !hasMatch) message = copy.unavailable
  else if (enabled && info && language && !info.primaryEnabled) message = copy.enablePrimary
  else if (!hasTracks) message = copy.noTracks

  return <>
    <Label className="font-normal" htmlFor={pickerId}>{copy.label}</Label>
    <ChoiceCombobox id={pickerId} label={copy.label} descriptionId={message ? `${languageId} ${statusId}` : languageId}
      value={language ?? SECONDARY_SUBTITLE_OFF} options={options} open={open} onOpenChange={onOpenChange}
      search={{ placeholder: languageCopy.search, empty: languageCopy.noResults }}
      trigger={<Button type="button" variant="outline" className="w-full min-w-28 justify-between gap-1 pl-2 text-sm font-normal">
        <span id={languageId} className="min-w-0 flex-1 truncate text-left">{language ? getSubtitleLanguageName(language, locale) : copy.off}</span>
        <ChevronsUpDownIcon aria-hidden="true" data-icon="inline-end" className="opacity-50" />
      </Button>}
      disabled={pending || (!hasTracks && !language)}
      onChange={value => onChange(value === SECONDARY_SUBTITLE_OFF ? null : value)} />
    {message && <p id={statusId} role="status" className="col-span-2 text-xs leading-relaxed text-muted-foreground">{message}</p>}
    {retry && onRetry && <Button type="button" variant="outline" className="col-span-2 justify-self-start" disabled={pending}
      onClick={onRetry}>{copy.retry}</Button>}
  </>
}
