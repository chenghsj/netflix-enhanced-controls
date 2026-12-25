import { ResetButton } from '@/components/reset-button'
import { DeleteButton } from '@/components/delete-button'
import { RESET_SCOPE_COPY } from '@/shared/reset-scopes'
import { PencilIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { KeyBindingKbd } from '@/components/key-binding-kbd'
import { Button } from '@/components/app-ui/button'
import { TableCell } from '@/components/app-ui/table'
import { getCopy } from '@/shared/i18n'
import { type ShortcutTarget } from '@/shared/shortcut-routing'
import { DEFAULT_SUBTITLE_BACKGROUND_CYCLE } from '@/shared/subtitle-background'
import { DEFAULT_SUBTITLE_SIZE_CYCLE, formatSubtitlePercentages } from '@/shared/subtitle-size-shortcuts'
import { getSubtitleSizeShortcutLabel, SUBTITLE_SIZE_COPY } from '@/shared/subtitle-size-copy'
import type { Locale, ShortcutAction, ShortcutSettings } from '@/shared/shortcut-types'
import type { useShortcutSettingsForm } from '@/shared/use-shortcut-settings-form'
import { ShortcutRow } from './shortcut-table-group'
import type { useSubtitleAppearanceEditor } from './use-subtitle-appearance-editor'

export function SubtitleAppearanceShortcutRows({ action, settings, locale, editor, updateSettings, conflictSwitch, isVisible }: {
  action: 'cycleSubtitleSize' | 'cycleSubtitleBackground'
  settings: ShortcutSettings; locale: Locale
  editor: ReturnType<typeof useSubtitleAppearanceEditor>
  updateSettings: ReturnType<typeof useShortcutSettingsForm>['updateSettings']
  conflictSwitch: (target: ShortcutTarget, disabled: boolean) => ReactNode
  isVisible: (action: ShortcutAction) => boolean
}) {
  const copy = getCopy(locale), reset = RESET_SCOPE_COPY[locale]
  const background = action === 'cycleSubtitleBackground'
  const rows = [action, ...(background ? [] : settings.subtitleSizeShortcuts)]
  return <>
    {rows.map(row => {
      const id = typeof row === 'string' ? row : row.id
      if (!isVisible(id)) return null
      const label = typeof row === 'string' ? copy.actions[row] : getSubtitleSizeShortcutLabel(row, locale)
      const binding = settings.bindings[id]
      const target = { group: 'general' as const, action: id }
      return <ShortcutRow key={id} target={target} aria-label={label}>
        <TableCell className="whitespace-normal"><span className="font-medium">{label}</span>
          {typeof row === 'string' && <span className="mt-1 block text-xs text-muted-foreground">{background
            ? formatSubtitlePercentages(settings.subtitleBackgroundCycle)
            : formatSubtitlePercentages(settings.subtitleSizeCycle)}</span>}
        </TableCell>
        <TableCell><KeyBindingKbd binding={binding.key} additionalKeys={binding.additionalKeys} emptyLabel={copy.unassignedShortcut} className="flex-wrap" />
        </TableCell>
        <TableCell>{conflictSwitch(target, false)}</TableCell>
        <TableCell><div className="flex items-center justify-end gap-2">
          <Button variant="ghost" size="icon" className="text-muted-foreground focus-visible:text-foreground" aria-label={`${copy.edit} ${label}`} onClick={event => editor.open(id, event.currentTarget)}><PencilIcon /></Button>
          {typeof row === 'string' ? <ResetButton locale={locale} variant="ghost" iconOnly className="text-muted-foreground focus-visible:text-foreground"
            label={background ? reset.subtitleBackgroundCycleLabel : reset.subtitleSizeCycleLabel}
            description={background ? reset.subtitleBackgroundCycle : reset.subtitleSizeCycle}
            onClick={() => updateSettings(current => background
              ? { ...current, subtitleBackgroundCycle: [...DEFAULT_SUBTITLE_BACKGROUND_CYCLE] }
              : { ...current, subtitleSizeCycle: [...DEFAULT_SUBTITLE_SIZE_CYCLE] })} />
            : <DeleteButton locale={locale} className="text-muted-foreground focus-visible:text-foreground" label={SUBTITLE_SIZE_COPY[locale].remove.replace('{action}', label)} onClick={() => updateSettings(current => {
              const bindings = { ...current.bindings }
              delete bindings[row.id]
              return { ...current, bindings, subtitleSizeShortcuts: current.subtitleSizeShortcuts.filter(item => item.id !== row.id) }
            })} />}
        </div></TableCell>
      </ShortcutRow>
    })}
  </>
}
