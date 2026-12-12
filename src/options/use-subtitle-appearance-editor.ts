import { useRef, useState } from 'react'
import { recordedKeysEqual } from '@/shared/shortcut-bindings'
import { captureShortcutEdit, evaluateShortcutEdit, type ShortcutEditSnapshot } from '@/shared/shortcut-edit'
import { getSubtitleSizeEditLimit, isSubtitleSizeList, SUBTITLE_SIZE_LIMITS } from '@/shared/subtitle-size-shortcuts'
import { isSubtitleBackgroundCycle, SUBTITLE_BACKGROUND_LIMITS } from '@/shared/subtitle-background'
import type { KeyBinding, ShortcutSettings, SubtitleSizeShortcutAction } from '@/shared/shortcut-types'
import type { useShortcutSettingsForm } from '@/shared/use-shortcut-settings-form'

type AppearanceAction = 'cycleSubtitleSize' | 'cycleSubtitleBackground' | SubtitleSizeShortcutAction
type Entry = { id: number; value: string }
type AppearanceDialog = {
  action: AppearanceAction
  kind: 'cycle' | 'fixed' | 'background'
  entries: Entry[]
  keys: (KeyBinding | null)[]
  saved: { edit: ShortcutEditSnapshot; entries: Entry[]; keys: (KeyBinding | null)[] }
  enableOnSave: boolean
}

const entryNumber = (entry: Entry) => entry.value.trim() ? Number(entry.value) : Number.NaN
const addLimit = (dialog: AppearanceDialog) => dialog.kind === 'background'
  ? SUBTITLE_BACKGROUND_LIMITS.count : SUBTITLE_SIZE_LIMITS.count

export function useSubtitleAppearanceEditor({ settings, updateSettings, supportsSubtitlePreservingPip }:
  Pick<ReturnType<typeof useShortcutSettingsForm>, 'settings' | 'updateSettings'> & { supportsSubtitlePreservingPip: boolean }) {
  const [dialog, setDialog] = useState<AppearanceDialog | null>(null)
  const returnFocus = useRef<HTMLButtonElement | null>(null)
  const open = (action: AppearanceAction, button: HTMLButtonElement | null, enableOnSave = false) => {
    const shortcut = settings.subtitleSizeShortcuts.find(item => item.id === action)
    const values = action === 'cycleSubtitleBackground' ? settings.subtitleBackgroundCycle
      : action === 'cycleSubtitleSize' ? settings.subtitleSizeCycle : shortcut?.sizes
    if (!values) return
    const entries = values.map((value, id) => ({ id, value: String(value) }))
    const binding = settings.bindings[action]
    const keys = [binding.key, ...(binding.additionalKeys ?? [])]
    const edit = captureShortcutEdit(settings, action === 'cycleSubtitleBackground'
      ? { kind: 'subtitleBackground', action } : { kind: 'subtitleSize', action })
    returnFocus.current = button
    setDialog({ action, kind: action === 'cycleSubtitleBackground' ? 'background' : shortcut?.kind ?? 'cycle',
      entries, keys, saved: { edit, entries, keys }, enableOnSave })
  }
  const values = dialog?.entries.map(entryNumber)
  const validEntries = dialog?.kind === 'background' ? isSubtitleBackgroundCycle(values)
    : Boolean(dialog && isSubtitleSizeList(values, dialog.kind === 'fixed' ? 1 : 2,
      dialog.kind === 'fixed' ? 1 : getSubtitleSizeEditLimit(dialog.saved.entries.length)))
  const evaluate = (current: ShortcutSettings, draft: AppearanceDialog) => evaluateShortcutEdit(current, {
    snapshot: draft.saved.edit, keys: { [draft.action]: draft.keys[0] },
    additionalKeys: { [draft.action]: draft.keys.slice(1) },
    value: draft.entries.map(entryNumber),
    enabled: draft.enableOnSave ? true : 'preserve',
  }, supportsSubtitlePreservingPip)
  const evaluation = dialog ? evaluate(settings, dialog) : null
  const canRestore = Boolean(dialog && (
    dialog.entries.length !== dialog.saved.entries.length ||
    dialog.entries.some((entry, index) => entry.value !== dialog.saved.entries[index].value) ||
    !recordedKeysEqual(dialog.keys, dialog.saved.keys)
  ))

  return {
    dialog, validEntries, canRestore, open,
    stale: evaluation?.stale, storageFull: evaluation?.storageFull, canSave: evaluation?.canSave,
    keyConflicts: dialog ? evaluation?.analysis.keyConflicts[dialog.action] : undefined,
    canAdd: Boolean(dialog && dialog.kind !== 'fixed' && dialog.entries.length < addLimit(dialog)),
    setValue: (id: number, value: string) => setDialog(current => current && { ...current,
      entries: current.entries.map(entry => entry.id === id ? { ...entry, value } : entry) }),
    move: (id: number, to: number) => setDialog(current => {
      if (!current || current.kind === 'fixed' || !current.entries[to]) return current
      const source = current.entries.find(entry => entry.id === id)
      if (!source) return current
      const entries = current.entries.filter(entry => entry.id !== id)
      entries.splice(to, 0, source)
      return { ...current, entries }
    }),
    add: () => setDialog(current => {
      if (!current || current.kind === 'fixed' || current.entries.length >= addLimit(current)) return current
      const id = Math.max(...current.entries.map(entry => entry.id)) + 1
      const choices = current.kind === 'background' ? [100, 25, 50, 75, 0, 55, 80]
        : [100, 125, 150, 175, 200, 225, 250, 275, 300, 80, 75, 50]
      const candidate = choices.find(value => !current.entries.some(entry => entryNumber(entry) === value))
      if (candidate === undefined) return current
      return { ...current, entries: [...current.entries, { id, value: String(candidate) }] }
    }),
    remove: (id: number) => setDialog(current => current && current.entries.length > 2
      ? { ...current, entries: current.entries.filter(entry => entry.id !== id) } : current),
    captureKeys: (keys: (KeyBinding | null)[]) => setDialog(current => current && { ...current, keys }),
    restore: () => setDialog(current => current && { ...current, entries: current.saved.entries, keys: current.saved.keys }),
    close: () => setDialog(null),
    restoreFocus: (event: Event) => {
      const button = returnFocus.current
      returnFocus.current = null
      const target = button?.isConnected && !button.disabled ? button : document.getElementById('shortcut-search')
      if (target) { event.preventDefault(); target.focus() }
    },
    save: () => {
      if (!dialog || !evaluation?.canSave) return
      updateSettings(current => evaluate(current, dialog).settings)
      setDialog(null)
    },
  }
}
