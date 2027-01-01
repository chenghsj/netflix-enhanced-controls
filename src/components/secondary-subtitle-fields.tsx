import { useEffect, useEffectEvent, useId, useState, type ReactNode } from 'react'

import { Input } from '@/components/app-ui/input'
import { Label } from '@/components/app-ui/label'
import { ChoiceCombobox } from '@/components/choice-combobox'
import { SettingLabelWithTooltip } from '@/components/setting-label-with-tooltip'
import { cn } from '@/lib/utils'
import { getCopy } from '@/shared/i18n'
import { SECONDARY_SUBTITLES_COPY } from '@/shared/secondary-subtitles-copy'
import type { Locale, SecondarySubtitleAppearance } from '@/shared/shortcut-types'
import { SUBTITLE_SIZE_LIMITS } from '@/shared/subtitle-size-shortcuts'
import { useNumericLabelDrag } from '@/shared/use-numeric-label-drag'

function PercentageField({ label, tooltip, infoLabel, value, min, max, onChange, popup }: {
  label: string; tooltip: string; infoLabel: string
  value: number; min: number; max: number
  onChange(value: number): void
  popup: boolean
}) {
  const id = useId()
  // Partial numbers and drag previews stay local. A drag only writes on release.
  const [draft, setDraft] = useState<string | null>(null)
  // Holding an arrow key or a spinner button changes the value many times a
  // second, and sync storage limits writes per minute. Save when it is released.
  const [held, setHeld] = useState(false)
  const [initial] = useState(value)
  const text = draft ?? String(value)
  const normalize = (number: number) => Number.isFinite(number)
    ? Math.min(max, Math.max(min, Math.round(number))) : popup ? value : initial
  const commit = () => {
    setHeld(false)
    if (draft === null) return
    setDraft(null)
    const next = normalize(Number.parseFloat(draft))
    if (next !== value) onChange(next)
  }
  // The pointer can be released outside the field.
  const release = useEffectEvent(commit)
  useEffect(() => {
    if (!held) return
    const onRelease = () => release()
    for (const event of ['pointerup', 'pointercancel']) window.addEventListener(event, onRelease)
    return () => {
      for (const event of ['pointerup', 'pointercancel']) window.removeEventListener(event, onRelease)
    }
  }, [held])
  const dragLabelProps = useNumericLabelDrag({
    value: text || String(value), min, max, step: 1,
    onValueChange: next => setDraft(next === String(value) ? null : next), onDragCommit: commit,
  })

  return <>
    <SettingLabelWithTooltip htmlFor={id} label={label} tooltip={tooltip} infoLabel={infoLabel}
      labelClassName={cn('items-center cursor-ew-resize touch-pan-y select-none', popup ? 'min-h-8 font-normal' : 'min-h-11')}
      labelProps={{ ...dragLabelProps, style: { cursor: 'ew-resize' } }} />
    <div className="relative w-0 min-w-full">
      <Input id={id} type="number" min={min} max={max} step={1} value={text}
        className={cn('ps-2 pe-6 tabular-nums', popup && 'text-sm')} aria-valuetext={text ? text + '%' : undefined}
        onChange={event => {
          const { value: input, valueAsNumber: next } = event.currentTarget
          if (!Number.isInteger(next) || next < min || next > max) {
            setDraft(input)
            // The dialog can be submitted before blur. Only its local state gets the bounded value.
            if (!popup) onChange(normalize(next))
            return
          }
          if (held) {
            setDraft(input)
            return
          }
          setDraft(null)
          if (next !== value) onChange(next)
        }}
        onWheel={event => event.currentTarget.blur()}
        onPointerDown={() => { if (popup) setHeld(true) }}
        onKeyUp={() => { if (held) commit() }}
        onBlur={commit} onKeyDown={event => {
          if (popup && event.repeat && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) setHeld(true)
          if (event.key === 'Enter' && popup) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-2 flex items-center text-xs text-muted-foreground">%</span>
    </div>
  </>
}

export function SecondarySubtitleFields({ locale, languageField, value, onChange, popup = false }: {
  locale: Locale
  languageField: ReactNode
  value: SecondarySubtitleAppearance
  onChange(patch: Partial<SecondarySubtitleAppearance>): void
  popup?: boolean
}) {
  const id = useId()
  const copy = SECONDARY_SUBTITLES_COPY[locale]
  const { infoLabel } = getCopy(locale)
  return <div className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)_fit-content(68%)] items-center gap-x-3', popup ? 'gap-y-2' : 'auto-rows-fr gap-y-1')}>
    {languageField}
    <Label htmlFor={id} className={popup ? 'font-normal' : 'min-h-11'}>{copy.positionLabel}</Label>
    <ChoiceCombobox<SecondarySubtitleAppearance['position']> id={id} modal={!popup} size="default"
      className={cn('w-full min-w-28 gap-1 pl-2 text-sm', popup && 'font-normal')} label={copy.positionLabel} value={value.position}
      options={[{ value: 'above', label: copy.above }, { value: 'below', label: copy.below }]}
      onChange={position => onChange({ position })} />
    <PercentageField label={copy.sizeLabel} tooltip={copy.sizeHelp} infoLabel={infoLabel} popup={popup}
      value={value.sizePercent} min={SUBTITLE_SIZE_LIMITS.min} max={SUBTITLE_SIZE_LIMITS.max}
      onChange={sizePercent => onChange({ sizePercent })} />
    <PercentageField label={copy.backgroundLabel} tooltip={copy.backgroundOpacityHelp} infoLabel={infoLabel} popup={popup}
      value={value.backgroundOpacityPercent} min={0} max={100}
      onChange={backgroundOpacityPercent => onChange({ backgroundOpacityPercent })} />
  </div>
}
