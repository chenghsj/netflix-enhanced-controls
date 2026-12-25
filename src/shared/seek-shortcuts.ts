import type { SeekShortcut, SeekShortcutAction, ShortcutAction, ShortcutSettings } from './shortcut-types'

export const SEEK_SHORTCUT_LIMITS = { seconds: 300, percentage: 100 } as const
const LEGACY_MAX_SEEK_SECONDS = 3600

export const isSeekShortcutAction = (value: string): value is SeekShortcutAction =>
  /^seek:[a-zA-Z0-9-]{1,64}$/.test(value)

export const isLegacySeekShortcut = (value: unknown): value is SeekShortcut => {
  if (!value || typeof value !== 'object') return false
  const shortcut = value as Partial<SeekShortcut>
  return typeof shortcut.id === 'string' && isSeekShortcutAction(shortcut.id) &&
    typeof shortcut.value === 'number' && Number.isInteger(shortcut.value) &&
    (shortcut.kind === 'relative'
      ? shortcut.value !== 0 && Math.abs(shortcut.value) <= LEGACY_MAX_SEEK_SECONDS
      : shortcut.kind === 'percentage' && shortcut.value >= 0 && shortcut.value <= 100)
}

export const isSeekShortcut = (value: unknown): value is SeekShortcut =>
  isLegacySeekShortcut(value) && (value.kind !== 'relative' || (value.value > 0 && value.value <= SEEK_SHORTCUT_LIMITS.seconds))

export type SeekDirection = 'backward' | 'forward'

export const getSeekPairAction = (shortcut: SeekShortcut, direction: SeekDirection): SeekShortcutAction =>
  `${shortcut.id}-${direction}`

export const getSeekShortcutActions = (shortcut: SeekShortcut): SeekShortcutAction[] =>
  shortcut.kind === 'relative'
    ? [getSeekPairAction(shortcut, 'backward'), getSeekPairAction(shortcut, 'forward')]
    : [shortcut.id]

export const resolveSeekShortcut = (settings: ShortcutSettings, action: ShortcutAction): SeekShortcut | undefined => {
  for (const shortcut of settings.seekShortcuts) {
    if (shortcut.kind === 'percentage' && shortcut.id === action) return shortcut
    if (shortcut.kind === 'relative') {
      if (getSeekPairAction(shortcut, 'backward') === action) return { ...shortcut, value: -shortcut.value }
      if (getSeekPairAction(shortcut, 'forward') === action) return shortcut
    }
  }
}
