import { DEFAULT_SETTINGS } from '../shortcut-settings'
import type { ShortcutSettings } from '../shortcut-types'

// With legacy aliases, the v33 item occupies 8,187 bytes for None or Dark,
// but 8,194 bytes for Translucent.
export const nearLimitSettings = (opacity: number): ShortcutSettings => {
  const settings: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
  settings.pip.subtitleBackground = opacity
  settings.bindings.mute.additionalKeys = [{ ...DEFAULT_SETTINGS.bindings.mute.key, code: 'Numpad0', key: '0' }]
  for (let index = 0; index < 25; index++) {
    const id = `seek:${crypto.randomUUID()}` as const
    settings.seekShortcuts.push({ id, kind: 'percentage', value: index + 10 })
    settings.bindings[id] = { enabled: true, key: null }
  }
  return settings
}
