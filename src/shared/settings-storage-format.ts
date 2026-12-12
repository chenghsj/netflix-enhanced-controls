import type { SubtitleBackgroundPreset } from './shortcut-types'
import { subtitleBackgroundPercent } from './subtitle-background'

export const SETTINGS_STORAGE_KEY = 'shortcutSettings'
const SYNC_ITEM_LIMIT_BYTES = 8192

// Older installations still read these aliases and add them on backup import.
export const settingsForStorage = <T extends Record<string, unknown>>(settings: T) => ({
  ...settings,
  spaceHold: settings.holdSpeed,
  subtitlePractice: settings.subtitleNavigation,
})

// Sync counts the UTF-8 JSON bytes and the ASCII storage key for each item.
export const fitsSyncItem = (key: string, value: unknown) =>
  new TextEncoder().encode(JSON.stringify(value)).byteLength + key.length <= SYNC_ITEM_LIMIT_BYTES

// v33 turns unknown numbers into Translucent even for unrelated edits.
// Keep an explicit Translucent selection distinguishable from the projection.
export const pipSyncPreset = (percent: number): SubtitleBackgroundPreset => {
  if (percent === subtitleBackgroundPercent('translucent')) return 'translucent'
  return percent < subtitleBackgroundPercent('dark') / 2 ? 'none' : 'dark'
}
