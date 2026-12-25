import { DeleteButton } from '@/components/delete-button'
import { GripVerticalIcon, PlusIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { DragHandle } from '@/components/drag-handle'
import { ShortcutKeysEditor } from '@/components/shortcut-keys-editor'
import { Alert, AlertTitle } from '@/components/app-ui/alert'
import { Button } from '@/components/app-ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/app-ui/dialog'
import { Input } from '@/components/app-ui/input'
import { Label } from '@/components/app-ui/label'
import { Separator } from '@/components/app-ui/separator'
import { getCopy } from '@/shared/i18n'
import { getShortcutLabels } from '@/shared/seek-shortcut-copy'
import { getSubtitleSizeEditLimit, isSubtitleSizePercent, SUBTITLE_SIZE_LIMITS } from '@/shared/subtitle-size-shortcuts'
import { SUBTITLE_SIZE_COPY } from '@/shared/subtitle-size-copy'
import { isSubtitleBackgroundPercent, SUBTITLE_BACKGROUND_LIMITS } from '@/shared/subtitle-background'
import { SUBTITLE_BACKGROUND_COPY } from '@/shared/subtitle-background-copy'
import type { Locale, ShortcutSettings } from '@/shared/shortcut-types'
import { SUBTITLE_NAVIGATION_COPY } from '@/shared/subtitle-navigation-copy'
import { useNumericLabelDrag } from '@/shared/use-numeric-label-drag'
import { useDragPreview } from '@/shared/use-drag-preview'
import { useDragReorder } from '@/shared/use-drag-reorder'
import type { useSubtitleAppearanceEditor } from './use-subtitle-appearance-editor'

function SubtitleValueLabel({ htmlFor, value, onValueChange, children, limits }: {
  limits: { min: number; max: number }
  htmlFor: string; value: string; onValueChange: (value: string) => void; children: string
}) {
  const dragLabelProps = useNumericLabelDrag({
    value, onValueChange, min: limits.min, max: limits.max, step: 1,
  })
  return <Label {...dragLabelProps} htmlFor={htmlFor}
    className="w-20 shrink-0 cursor-ew-resize touch-pan-y select-none" style={{ cursor: 'ew-resize' }}>{children}</Label>
}

export function SubtitleAppearanceDialog({ editor, settings, locale }: {
  editor: ReturnType<typeof useSubtitleAppearanceEditor>; settings: ShortcutSettings; locale: Locale
}) {
  const { dialog } = editor
  const copy = getCopy(locale)
  const sizeCopy = SUBTITLE_SIZE_COPY[locale]
  const background = dialog?.kind === 'background'
  const backgroundCopy = SUBTITLE_BACKGROUND_COPY[locale]
  const dialogCopy = background ? backgroundCopy : sizeCopy
  const limits = background ? SUBTITLE_BACKGROUND_LIMITS : SUBTITLE_SIZE_LIMITS
  const isValidPercent = background ? isSubtitleBackgroundPercent : isSubtitleSizePercent
  const range = background ? backgroundCopy.range.replace('{count}', String(limits.count))
    : dialog?.kind === 'cycle' ? sizeCopy.cycleRange.replace('{count}', String(getSubtitleSizeEditLimit(dialog.saved.entries.length)))
      : sizeCopy.range
  const labels: Record<string, string> = { ...getShortcutLabels(settings, locale), ...SUBTITLE_NAVIGATION_COPY[locale] }
  const firstInput = useRef<HTMLInputElement>(null)
  const keyboardGrip = useRef<HTMLButtonElement | null>(null)
  const { setDragPreview, removeDragPreview } = useDragPreview()
  const sorting = useDragReorder({
    keys: dialog?.entries.map(entry => entry.id) ?? [], scope: dialog,
    onReorder: (id, _from, to) => editor.move(id, to),
    onFinish: removeDragPreview,
  })
  useLayoutEffect(() => {
    keyboardGrip.current?.focus({ preventScroll: true })
    keyboardGrip.current = null
  }, [dialog?.entries])
  return <Dialog open={Boolean(dialog)} onOpenChange={open => { if (!open) editor.close() }}>
    <DialogContent size="wide" className="flex flex-col overflow-hidden" onOpenAutoFocus={event => {
      if (!firstInput.current) return
      event.preventDefault()
      firstInput.current.focus()
    }} onCloseAutoFocus={editor.restoreFocus}>
      <DialogHeader className="shrink-0">
        <DialogTitle>{dialogCopy.edit}</DialogTitle>
        <DialogDescription className="text-pretty">{background ? range : dialog?.kind === 'fixed' ? sizeCopy.fixedDescription : sizeCopy.description}</DialogDescription>
      </DialogHeader>
      <div className="-mx-2 flex min-h-0 min-w-0 flex-col gap-5 overflow-y-auto px-2 pt-1 pb-2">
        <fieldset className="min-w-0 space-y-3" aria-describedby={background ? undefined : 'subtitle-appearance-range'}>
          <legend className={background ? 'sr-only' : 'mb-2 text-sm font-medium'}>{background ? copy.pipControls.subtitleBackground : sizeCopy.sizes}</legend>
          {!background && <p id="subtitle-appearance-range" className="text-xs leading-relaxed text-muted-foreground">{range}</p>}
          <p id="subtitle-order-help" className="sr-only">{sizeCopy.keyboardHint}</p>
          <ol {...sorting.listProps} className="grid gap-2">
            {dialog?.entries.map(({ id, value }, index) => {
              const position = String(index + 1)
              const inputId = `subtitle-${background ? 'background' : 'size'}-value-${id}`
              const label = dialog.kind === 'fixed' ? sizeCopy.size : `${background ? backgroundCopy.opacity : sizeCopy.size} ${position}`
              const percent = value.trim() ? Number(value) : Number.NaN
              const duplicate = dialog.entries.some(other => other.id !== id && other.value.trim() && Number(other.value) === percent)
              return <li key={id} style={sorting.getRowStyle(id)}
                className="relative flex min-w-0 items-center gap-1.5 sm:gap-2">
                {dialog.kind !== 'fixed' && <DragHandle><button type="button" draggable
                  aria-label={background ? `${sizeCopy.dragHint} · ${label}` : sizeCopy.reorder.replace('{index}', position)}
                  aria-describedby="subtitle-order-help" aria-keyshortcuts="ArrowUp ArrowDown" title={sizeCopy.dragHint}
                  onDragStart={event => {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', background ? 'subtitle-background' : 'subtitle-size')
                    setDragPreview(event, event.currentTarget.closest('li')!)
                    sorting.start(event, id)
                  }}
                  onKeyDown={event => {
                    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
                    event.preventDefault()
                    const to = index + (event.key === 'ArrowUp' ? -1 : 1)
                    if (!dialog.entries[to]) return
                    keyboardGrip.current = event.currentTarget
                    editor.move(id, to)
                  }}><GripVerticalIcon aria-hidden="true" className="pointer-events-none size-4" /></button></DragHandle>}
                <SubtitleValueLabel htmlFor={inputId} value={value} limits={limits} onValueChange={next => editor.setValue(id, next)}>
                  {label}
                </SubtitleValueLabel>
                <Input ref={index === 0 ? firstInput : undefined} id={inputId} type="number"
                  className="w-20 shrink-0 max-[400px]:w-16 max-[400px]:px-1 sm:w-24"
                  min={limits.min} max={limits.max} step={1} value={value}
                  aria-invalid={!isValidPercent(percent) || duplicate}
                  aria-describedby={!editor.validEntries ? 'subtitle-appearance-error' : background ? undefined : 'subtitle-appearance-range'}
                  onChange={event => editor.setValue(id, event.target.value)} />
                <span aria-hidden="true">%</span>
                <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                  {!background && percent === 100 && <span className="hidden sm:inline">{sizeCopy.original}</span>}
                </span>
                {dialog.kind !== 'fixed' && <DeleteButton locale={locale} className="text-muted-foreground focus-visible:text-foreground" disabled={dialog.entries.length <= 2}
                  label={background ? sizeCopy.remove.replace('{action}', label) : sizeCopy.removeSize.replace('{index}', position)}
                  onClick={() => editor.remove(id)} />}
              </li>
            })}
          </ol>
          {dialog && dialog.kind !== 'fixed' && <Button variant="outline" disabled={!editor.canAdd} onClick={editor.add}>
            <PlusIcon data-icon="inline-start" />{background ? backgroundCopy.add : sizeCopy.addSize}
          </Button>}
          {!editor.validEntries && dialog && <p id="subtitle-appearance-error" role="alert" className="text-sm text-destructive">{dialogCopy.invalid}</p>}
        </fieldset>
        <Separator />
        <ShortcutKeysEditor bindings={dialog?.keys ?? [null]} locale={locale}
          onChange={editor.captureKeys} aria-label={copy.key} clearLabel={copy.clearShortcut}
          tabIndex={0} conflicts={editor.keyConflicts} actionLabel={action => labels[action]}
          onClick={event => event.currentTarget.focus()} />
        {editor.stale && <Alert variant="destructive"><AlertTitle>{sizeCopy.changed}</AlertTitle></Alert>}
        {editor.storageFull && <Alert variant="destructive"><AlertTitle>{copy.settingsStorageFull}</AlertTitle></Alert>}
      </div>
      <DialogFooter className="shrink-0 sm:justify-between">
        <Button type="button" variant="ghost" onClick={editor.restore} disabled={!editor.canRestore}>{copy.restore}</Button>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={editor.close}>{copy.cancel}</Button><Button disabled={!editor.canSave} onClick={editor.save}>{copy.save}</Button>
        </div>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
