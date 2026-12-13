import { useId, useMemo, useState, type ReactElement, type ReactNode } from 'react'
import { PencilIcon } from 'lucide-react'

import { Button } from '@/components/app-ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/app-ui/dialog'
import { Switch } from '@/components/app-ui/switch'
import { TableCell, TableRow } from '@/components/app-ui/table'
import { SecondarySubtitleFields } from '@/components/secondary-subtitle-fields'
import { KeyBindingKbd } from '@/components/key-binding-kbd'
import { ResetButton } from '@/components/reset-button'
import { LanguagePicker } from '@/components/language-picker'
import { SettingLabelWithTooltip } from '@/components/setting-label-with-tooltip'
import { cn } from '@/lib/utils'
import { SECONDARY_SUBTITLE_TARGET } from '@/shared/feature-management'
import { getCopy } from '@/shared/i18n'
import { RESET_SCOPE_COPY } from '@/shared/reset-scopes'
import { DEFAULT_SECONDARY_SUBTITLE_SETTINGS } from '@/shared/shortcut-settings'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import type { ShortcutTarget } from '@/shared/shortcut-routing'
import type { Locale, ShortcutSettings } from '@/shared/shortcut-types'
import { normalizeSubtitleFavorites } from '@/shared/subtitle-favorites'
import { getSecondarySubtitleLanguageOptions, getSubtitleLanguageLabel, SECONDARY_SUBTITLE_OFF } from '@/shared/subtitle-language-catalog'
import type { SecondarySubtitleActivation } from '@/shared/use-subtitle-activation'
import type { useShortcutSettingsForm } from '@/shared/use-shortcut-settings-form'
import { ShortcutRow, ShortcutTableGroup } from './shortcut-table-group'

type Props = {
  activation: SecondarySubtitleActivation
  settings: ShortcutSettings
  locale: Locale
  updateSettings: ReturnType<typeof useShortcutSettingsForm>['updateSettings']
  open: boolean
  collapsible: boolean
  conflictSwitch(target: ShortcutTarget, disabled: boolean, label: string): ReactNode
  onOpenChange(open: boolean): void
  onEdit(button: HTMLButtonElement): void
  onResetBinding(): void
}

function SecondaryLanguagePicker({ locale, value, onChange, open, onOpenChange, anchor }: {
  locale: Locale
  value: string | null
  onChange(language: string | null): void
  open: boolean
  onOpenChange(open: boolean): void
  anchor?: ReactElement
}) {
  const languageId = useId()
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const appCopy = getCopy(locale)
  const languageCopy = appCopy.subtitleFavorites
  const options = useMemo(() => open ? getSecondarySubtitleLanguageOptions(locale, value, copy.off).options : [],
    [open, locale, value, copy.off])

  return <>
    {!anchor && <SettingLabelWithTooltip htmlFor={languageId} label={copy.languageLabel} tooltip={copy.description} infoLabel={appCopy.infoLabel} />}
    <LanguagePicker id={languageId} label={copy.languageLabel} value={[value ?? SECONDARY_SUBTITLE_OFF]} options={options}
      modal selection="single" selectionLabel={value ? getSubtitleLanguageLabel(value, locale) : copy.off}
      anchor={anchor} open={open} onOpenChange={onOpenChange}
      className="w-full min-w-0 gap-1 pl-2" placeholder={copy.off}
      search={{ placeholder: languageCopy.search, empty: languageCopy.noResults }}
      createOptions={query => {
        const [choice] = normalizeSubtitleFavorites([{ language: query }])
        return choice ? [{ value: choice.language, label: languageCopy.useCode.replace('{code}', choice.language) }] : []
      }}
      onChange={(_, option) => onChange(option.value === SECONDARY_SUBTITLE_OFF ? null : option.value)} />
  </>
}

function SecondarySettingsForm({ locale, settings, updateSettings, onSave }: Pick<Props, 'locale' | 'settings' | 'updateSettings'> & {
  onSave(language: string | null): void
}) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const appCopy = getCopy(locale)
  const [initial] = useState(() => ({ language: settings.secondarySubtitleLanguage, ...settings.secondarySubtitleAppearance }))
  const [language, setLanguage] = useState(initial.language)
  const [appearance, setAppearance] = useState(settings.secondarySubtitleAppearance)

  const save = () => {
    const { position, sizePercent, backgroundOpacityPercent } = appearance
    // Keep changes made elsewhere while the dialog was open.
    const patch = {
      ...(position !== initial.position && { position }),
      ...(sizePercent !== initial.sizePercent && { sizePercent }),
      ...(backgroundOpacityPercent !== initial.backgroundOpacityPercent && { backgroundOpacityPercent }),
    }
    if (language !== initial.language || Object.keys(patch).length) updateSettings(current => ({
      ...current,
      ...(language !== initial.language && { secondarySubtitleLanguage: language }),
      ...(language !== initial.language && !language && { secondarySubtitlesEnabled: false }),
      secondarySubtitleAppearance: { ...current.secondarySubtitleAppearance, ...patch },
    }))
    onSave(language)
  }

  return <form className="grid gap-4" noValidate onSubmit={event => { event.preventDefault(); save() }}>
    <SecondarySubtitleFields locale={locale} value={appearance}
      languageField={<SecondaryLanguagePicker locale={locale} value={language} onChange={setLanguage}
        open={pickerOpen} onOpenChange={setPickerOpen} />}
      onChange={patch => setAppearance(current => ({ ...current, ...patch }))} />
    <DialogFooter className="flex-wrap">
      <DialogClose asChild><Button type="button" variant="outline">{appCopy.cancel}</Button></DialogClose>
      <Button type="submit">{appCopy.save}</Button>
    </DialogFooter>
  </form>
}

export function SecondarySubtitlesSettings({ activation, settings, locale, open, collapsible, conflictSwitch, updateSettings, onOpenChange, onEdit, onResetBinding }: Props) {
  const [editing, setEditing] = useState(false)
  const [choosingLanguage, setChoosingLanguage] = useState(false)
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const appCopy = getCopy(locale)
  const { getSwitchProps, notice, noticeId, cancel, changeLanguage } = activation
  const switchProps = getSwitchProps(() => setChoosingLanguage(true))
  const actionLabel = copy.shortcutLabel
  const binding = settings.bindings[SECONDARY_SUBTITLE_TARGET.action]
  const language = settings.secondarySubtitleLanguage
  const appearance = settings.secondarySubtitleAppearance
  const finishEditing = (selected: string | null) => {
    setEditing(false)
    if (!selected) cancel()
  }
  const resetPreferences = () => {
    cancel()
    updateSettings(current => ({ ...current, ...DEFAULT_SECONDARY_SUBTITLE_SETTINGS }))
  }
  const fields = [
    [copy.languageLabel, language ? getSubtitleLanguageLabel(language, locale) : copy.off],
    [copy.positionLabel, copy[appearance.position]],
    [copy.sizeLabel, appearance.sizePercent + '%'],
    [copy.backgroundLabel, appearance.backgroundOpacityPercent + '%'],
  ]

  return <ShortcutTableGroup id="dual-subtitles" label={copy.title} open={open} onOpenChange={onOpenChange}
    collapsible={collapsible} columns={[40, 30, 15, 15]}
    controls={<>
      {notice && <span id={noticeId} role="status" className="text-xs text-muted-foreground">{notice}</span>}
      <label className="flex items-center gap-2 text-sm">
        {appCopy.status}
        <SecondaryLanguagePicker locale={locale} value={language} open={choosingLanguage}
          onOpenChange={setChoosingLanguage} onChange={next => changeLanguage(next, true)}
          anchor={<Switch {...switchProps} aria-label={`${copy.title} ${appCopy.status}`}
            aria-haspopup={language ? undefined : 'dialog'} />} />
      </label>
    </>}>
    <TableRow aria-label={copy.settings}>
      <TableCell colSpan={3} className="whitespace-normal">
        <dl className="grid grid-cols-[2fr_2fr_1fr_1fr] gap-3">
          {fields.map(([label, value]) => <div key={label} className="min-w-0 wrap-anywhere">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 tabular-nums">{value}</dd>
          </div>)}
        </dl>
      </TableCell>
      <TableCell><div className="flex items-center justify-end gap-2">
        <Dialog open={editing} onOpenChange={setEditing}>
          <DialogTrigger asChild><Button variant="ghost" size="icon" className="text-muted-foreground focus-visible:text-foreground"
            aria-label={appCopy.edit + ' ' + copy.settings}><PencilIcon /></Button></DialogTrigger>
          <DialogContent size="compact" onOpenAutoFocus={event => {
            const picker = (event.target as HTMLElement).querySelector<HTMLElement>('[role=combobox]')
            if (picker) { event.preventDefault(); picker.focus({ preventScroll: true }) }
          }}>
            <DialogHeader>
              <DialogTitle>{copy.settings}</DialogTitle>
              <DialogDescription className={language ? 'sr-only' : undefined}>{copy.enablePrimary}</DialogDescription>
            </DialogHeader>
            <SecondarySettingsForm locale={locale} settings={settings} updateSettings={updateSettings} onSave={finishEditing} />
          </DialogContent>
        </Dialog>
        <ResetButton locale={locale} variant="ghost" iconOnly className="text-muted-foreground focus-visible:text-foreground"
          label={appCopy.reset + ' ' + copy.settings} description={RESET_SCOPE_COPY[locale].secondarySubtitle} onClick={resetPreferences} />
      </div></TableCell>
    </TableRow>
    <ShortcutRow target={SECONDARY_SUBTITLE_TARGET} aria-label={actionLabel}>
      <TableCell className="font-medium whitespace-normal">{actionLabel}</TableCell>
      <TableCell>
        <KeyBindingKbd binding={binding.key} additionalKeys={binding.additionalKeys} emptyLabel={appCopy.unassignedShortcut}
          className={cn('flex-wrap', !binding.enabled && 'opacity-50')} />
      </TableCell>
      <TableCell>{conflictSwitch(SECONDARY_SUBTITLE_TARGET, false, actionLabel)}</TableCell>
      <TableCell><div className="flex items-center justify-end gap-2">
        <Button variant="ghost" size="icon" className="text-muted-foreground focus-visible:text-foreground"
          aria-label={appCopy.edit + ' ' + actionLabel} onClick={event => onEdit(event.currentTarget)}><PencilIcon /></Button>
        <ResetButton locale={locale} variant="ghost" iconOnly className="text-muted-foreground focus-visible:text-foreground"
          label={appCopy.reset + ' ' + actionLabel} description={RESET_SCOPE_COPY[locale].binding} onClick={onResetBinding} />
      </div></TableCell>
    </ShortcutRow>
  </ShortcutTableGroup>
}
