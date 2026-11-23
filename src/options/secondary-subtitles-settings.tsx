import { useId, useMemo, useState } from 'react'
import { PencilIcon } from 'lucide-react'

import { Alert, AlertDescription } from '@/components/app-ui/alert'
import { Button } from '@/components/app-ui/button'
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/app-ui/dialog'
import { Input } from '@/components/app-ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/app-ui/table'
import { Switch } from '@/components/app-ui/switch'
import { KeyBindingKbd } from '@/components/key-binding-kbd'
import { LanguagePicker } from '@/components/language-picker'
import { SettingLabelWithTooltip } from '@/components/setting-label-with-tooltip'
import { cn } from '@/lib/utils'
import { SECONDARY_SUBTITLE_TARGET } from '@/shared/feature-management'
import { getCopy } from '@/shared/i18n'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import type { Locale, SecondarySubtitleAppearance, ShortcutSettings } from '@/shared/shortcut-types'
import { normalizeSubtitleFavorites } from '@/shared/subtitle-favorites'
import { getSubtitleLanguageLabel, getSubtitleLanguageOptions } from '@/shared/subtitle-language-catalog'
import { SUBTITLE_SIZE_LIMITS } from '@/shared/subtitle-size-shortcuts'
import { useNumericLabelDrag } from '@/shared/use-numeric-label-drag'
import { useSubtitleActivation } from '@/shared/use-subtitle-activation'
import type { useShortcutSettingsForm } from '@/shared/use-shortcut-settings-form'
import { ShortcutGroupToggle, ShortcutRow } from './shortcut-table-group'

type Props = Pick<ReturnType<typeof useShortcutSettingsForm>, 'settings' | 'updateSettings'> & {
  locale: Locale
  groupId: string
  open: boolean
  collapsible: boolean
  onOpenChange(open: boolean): void
  onEdit(button: HTMLButtonElement): void
}

type SettingsDraft = Record<keyof SecondarySubtitleAppearance, string> & {
  language: string | null
  initialLanguage: string | null
  initialAppearance: SecondarySubtitleAppearance
}

const setSecondarySubtitlesEnabled = (current: ShortcutSettings, enabled: boolean): ShortcutSettings => ({
  ...current,
  secondarySubtitlesEnabled: enabled && current.secondarySubtitleLanguage !== null,
})

const opacityLimits = { min: 0, max: 100 }

function normalizePercent(text: string, fallback: number, { min, max }: { min: number; max: number }) {
  const value = Number.parseFloat(text)
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback
}

function PercentageField({ id, label, tooltip, infoLabel, value, fallback, limits, onValueChange }: {
  id: string; label: string; tooltip: string; infoLabel: string
  value: string; fallback: number; limits: { min: number; max: number }
  onValueChange(value: string): void
}) {
  const dragLabelProps = useNumericLabelDrag({
    value: value || String(fallback), ...limits, step: 1, onValueChange,
  })

  return <div className="flex items-center justify-between gap-3">
    <SettingLabelWithTooltip htmlFor={id} label={label} tooltip={tooltip} infoLabel={infoLabel}
      labelClassName="min-h-11 items-center cursor-ew-resize touch-pan-y select-none"
      labelProps={{ ...dragLabelProps, style: { cursor: 'ew-resize' } }} />
    <div className="relative w-20 shrink-0">
      <Input id={id} type="number" {...limits} step={1} value={value}
        className="ps-2 pe-6 tabular-nums" aria-valuetext={value ? `${value}%` : undefined}
        onChange={event => onValueChange(event.currentTarget.value)}
        onBlur={event => onValueChange(String(normalizePercent(event.currentTarget.value, fallback, limits)))} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-xs text-muted-foreground">%</span>
    </div>
  </div>
}

export function SecondarySubtitlesSettings({ settings, locale, updateSettings, groupId, open, collapsible, onOpenChange, onEdit }: Props) {
  const id = useId()
  const languageId = `${id}-language`
  const [pickerOpen, setPickerOpen] = useState(false)
  const [draft, setDraft] = useState<SettingsDraft | null>(null)
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const appCopy = getCopy(locale)
  const languageCopy = appCopy.subtitleFavorites
  const language = settings.secondarySubtitleLanguage
  const draftLanguage = draft?.language ?? null
  const appearance = settings.secondarySubtitleAppearance
  const binding = settings.bindings[SECONDARY_SUBTITLE_TARGET.action]
  const { setEnabled, pending, error } = useSubtitleActivation({ settings, updateSettings }, setSecondarySubtitlesEnabled)
  const options = useMemo(() => {
    const items = getSubtitleLanguageOptions(locale)
    // The playback popup can select title-specific language tags.
    return draftLanguage && !items.some(option => option.value === draftLanguage)
      ? [...items, { value: draftLanguage, keywords: [], label: getSubtitleLanguageLabel(draftLanguage, locale) }]
      : items
  }, [draftLanguage, locale])
  const changeAppearanceDraft = (key: keyof SecondarySubtitleAppearance, value: string) =>
    setDraft(current => current && { ...current, [key]: value })
  const saveDraft = () => {
    if (!draft) return
    const sizePercent = normalizePercent(draft.sizePercent, draft.initialAppearance.sizePercent, SUBTITLE_SIZE_LIMITS)
    const backgroundOpacityPercent = normalizePercent(draft.backgroundOpacityPercent, draft.initialAppearance.backgroundOpacityPercent, opacityLimits)
    const languageChanged = draft.language !== draft.initialLanguage
    const appearancePatch = {
      ...(sizePercent !== draft.initialAppearance.sizePercent && { sizePercent }),
      ...(backgroundOpacityPercent !== draft.initialAppearance.backgroundOpacityPercent && { backgroundOpacityPercent }),
    }
    if (languageChanged || Object.keys(appearancePatch).length) updateSettings(current => ({
      ...current,
      ...(languageChanged && { secondarySubtitleLanguage: draft.language }),
      secondarySubtitleAppearance: { ...current.secondarySubtitleAppearance, ...appearancePatch },
    }))
    setPickerOpen(false)
    setDraft(null)
  }

  return <Dialog open={draft !== null} onOpenChange={editing => {
    setPickerOpen(false)
    setDraft(editing ? {
      language,
      initialLanguage: language,
      initialAppearance: appearance,
      sizePercent: String(appearance.sizePercent),
      backgroundOpacityPercent: String(appearance.backgroundOpacityPercent),
    } : null)
  }}>
    <ShortcutRow target={SECONDARY_SUBTITLE_TARGET} aria-label={copy.title} className="hover:bg-transparent has-aria-expanded:bg-transparent">
      <TableCell className={cn('font-medium whitespace-normal', collapsible && 'p-0')}>
        {collapsible
          ? <ShortcutGroupToggle label={copy.title} open={open} aria-controls={groupId}
              onClick={() => {
                if (open) setPickerOpen(false)
                onOpenChange(!open)
              }} className="w-full px-2 font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring" />
          : <span>{copy.title}</span>}
        {error && <Alert variant="destructive" className={collapsible ? 'mx-2 mb-2' : 'mt-2'}>
          <AlertDescription>{copy.permission}</AlertDescription>
        </Alert>}
      </TableCell>
      <TableCell>
        <KeyBindingKbd binding={binding.key} additionalKeys={binding.additionalKeys} emptyLabel={appCopy.unassignedShortcut}
          className={binding.enabled ? 'flex-wrap' : 'flex-wrap opacity-50'} />
      </TableCell>
      <TableCell>
        <Switch checked={settings.secondarySubtitlesEnabled} aria-label={copy.title}
          disabled={!settings.enabled || !language || pending} aria-busy={pending} onCheckedChange={setEnabled} />
      </TableCell>
      <TableCell>
        <div className="flex justify-end">
          <Button variant="ghost" size="icon" className="text-muted-foreground focus-visible:text-foreground"
            aria-label={`${appCopy.edit} ${copy.title}`} onClick={event => onEdit(event.currentTarget)}><PencilIcon /></Button>
        </div>
      </TableCell>
    </ShortcutRow>
    <TableRow id={groupId} hidden={!open} role="presentation" className="hover:bg-transparent">
      <TableCell colSpan={4} className="p-0 whitespace-normal">
        <Table aria-label={copy.settings} className="table-fixed" data-nested="true">
          <colgroup><col className="w-[40%]" /><col className="w-[22%]" /><col className="w-[26%]" /><col className="w-[12%]" /></colgroup>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead scope="col" className="ps-8 whitespace-normal">{copy.languageLabel}</TableHead>
              <TableHead scope="col" className="whitespace-normal">{copy.sizeLabel}</TableHead>
              <TableHead scope="col" className="whitespace-normal">{copy.backgroundLabel}</TableHead>
              <TableHead scope="col" className="text-right whitespace-normal">{appCopy.columnActions}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell className={cn('ps-8 whitespace-normal', !language && 'text-muted-foreground')}>
                {language ? getSubtitleLanguageLabel(language, locale) : copy.languageNotSet}
              </TableCell>
              <TableCell className="tabular-nums">{appearance.sizePercent}%</TableCell>
              <TableCell className="tabular-nums">{appearance.backgroundOpacityPercent}%</TableCell>
              <TableCell className="text-right">
                <DialogTrigger asChild><Button variant="ghost" size="icon" className="text-muted-foreground focus-visible:text-foreground"
                  aria-label={`${appCopy.edit} ${copy.settings}`}><PencilIcon /></Button></DialogTrigger>
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </TableCell>
    </TableRow>
    <DialogContent size="compact" showCloseButton={false} aria-describedby={undefined}
      onOpenAutoFocus={event => {
        const picker = document.getElementById(languageId)
        if (!picker?.matches(':enabled')) return
        event.preventDefault()
        picker.focus()
      }}>
      <DialogHeader><DialogTitle>{copy.settings}</DialogTitle></DialogHeader>
      {draft && <form className="grid gap-4" noValidate onSubmit={event => { event.preventDefault(); saveDraft() }}>
        <div className="grid gap-2">
          <div className="grid min-w-0 gap-2 pb-2">
            <SettingLabelWithTooltip htmlFor={languageId} label={copy.languageLabel} tooltip={copy.description} infoLabel={appCopy.infoLabel} />
            {/* The picker portals outside the dialog, so its list needs its own scroll lock. */}
            <LanguagePicker id={languageId} label={copy.languageLabel} value={draftLanguage ? [draftLanguage] : []} options={options}
              modal selection="single" selectionLabel={draftLanguage ? getSubtitleLanguageLabel(draftLanguage, locale) : ''}
              open={pickerOpen} onOpenChange={setPickerOpen}
              className="min-w-0 w-full" placeholder={languageCopy.chooseLanguage}
              search={{ placeholder: languageCopy.search, empty: languageCopy.noResults }} disabled={pending}
              createOptions={query => {
                const [choice] = normalizeSubtitleFavorites([{ language: query }])
                return choice ? [{ value: choice.language, label: languageCopy.useCode.replace('{code}', choice.language) }] : []
              }}
              onChange={(_, option) => setDraft(current => current && { ...current, language: option.value })} />
          </div>
          <PercentageField id={`${id}-size`} label={copy.sizeLabel} tooltip={copy.sizeHelp} infoLabel={appCopy.infoLabel}
            value={draft.sizePercent} fallback={draft.initialAppearance.sizePercent} limits={SUBTITLE_SIZE_LIMITS}
            onValueChange={value => changeAppearanceDraft('sizePercent', value)} />
          <PercentageField id={`${id}-opacity`} label={copy.backgroundLabel} tooltip={copy.backgroundOpacityHelp} infoLabel={appCopy.infoLabel}
            value={draft.backgroundOpacityPercent} fallback={draft.initialAppearance.backgroundOpacityPercent} limits={opacityLimits}
            onValueChange={value => changeAppearanceDraft('backgroundOpacityPercent', value)} />
        </div>
        <DialogFooter>
          <DialogClose asChild><Button type="button" variant="outline">{appCopy.cancel}</Button></DialogClose>
          <Button type="submit">{appCopy.save}</Button>
        </DialogFooter>
      </form>}
    </DialogContent>
  </Dialog>
}
