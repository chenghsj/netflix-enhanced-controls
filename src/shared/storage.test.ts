import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import {
  SETTINGS_STORAGE_KEY, SETTINGS_COMPATIBILITY_KEY, UI_STYLE_STORAGE_KEY,
  getSettings, initializeSettingsCompatibility, saveSettings, updateSettings, fitsSettingsStorageLimit,
} from '@/shared/storage'
import type { ShortcutSettings } from './shortcut-types'
import { UI_STYLES } from '@/shared/ui-styles'

const bytes = (key: string, value: unknown) => key.length + new TextEncoder().encode(JSON.stringify(value)).byteLength
const lastWrite = () => vi.mocked(chrome.storage.sync.set).mock.calls.at(-1)![0] as Record<string, unknown>

describe('settings storage', () => {
  it.each([[24, 'none'], [72, 'dark']] as const)('records an explicit offline return from %i percent to %s on the writer', async (opacity, preset) => {
    const current = { ...DEFAULT_SETTINGS, pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: opacity } }
    await saveSettings(current)
    const numeric = lastWrite()
    expect(numeric.shortcutLegacyPipPresetSelected).toBe(preset)
    await updateSettings(s => ({ ...s, pip: { ...s.pip, subtitleBackground: 'translucent' } }))
    await updateSettings(s => ({ ...s, pip: { ...s.pip, subtitleBackground: preset } }))
    expect(lastWrite().shortcutLegacyPipPresetSelected).toBe(true)
    await updateSettings(s => ({ ...s, theme: 'dark' }))
    expect(lastWrite().shortcutLegacyPipPresetSelected).toBe(true)
    await saveSettings(current)
    expect(lastWrite().shortcutLegacyPipPresetSelected).toBe(preset)
    expect(await getSettings()).toEqual(current)
  })

  it('can rebuild an exact current snapshot from the shared PiP preset and numeric opacity alone', async () => {
    const current = { ...DEFAULT_SETTINGS, pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: 72 } }
    await saveSettings(current)
    expect(lastWrite()[SETTINGS_STORAGE_KEY]).toMatchObject({
      version: current.version, pip: { subtitleBackground: 'dark', customBackgroundPercent: 72 },
    })
    await chrome.storage.sync.set({ [SETTINGS_COMPATIBILITY_KEY]: undefined })
    expect(await getSettings()).toEqual(current)
    await initializeSettingsCompatibility()
    expect(lastWrite()[SETTINGS_COMPATIBILITY_KEY]).toEqual({ ...current, sharesV35Snapshot: true })
  })

  it('can upgrade, disable and edit a near-limit v33 installation without discarding shortcuts', async () => {
    const current: ShortcutSettings = structuredClone(DEFAULT_SETTINGS)
    current.bindings.mute.additionalKeys = [{ ...DEFAULT_SETTINGS.bindings.mute.key, code: 'KeyJ', key: 'j' }]
    for (let index = 0; index < 25; index++) {
      const id = `seek:${crypto.randomUUID()}` as const
      current.seekShortcuts.push({ id, kind: 'percentage', value: index })
      current.bindings[id] = { enabled: true, key: null }
    }
    const old = {
      ...current, version: 33, subtitleBackground: undefined, subtitleBackgroundCycle: undefined,
      secondarySubtitlesEnabled: undefined, secondarySubtitleLanguage: undefined, secondarySubtitleAppearance: undefined,
      bindings: Object.fromEntries(Object.entries(current.bindings).filter(([action]) => action !== 'cycleSubtitleBackground' && action !== 'toggleSecondarySubtitles')),
      spaceHold: current.holdSpeed, subtitlePractice: current.subtitleNavigation,
    }
    expect(bytes(SETTINGS_STORAGE_KEY, old)).toBeLessThanOrEqual(8192)
    expect(bytes(SETTINGS_STORAGE_KEY, { ...old, ...current })).toBeGreaterThan(8192)
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: JSON.parse(JSON.stringify(old)) })
    vi.mocked(chrome.storage.sync.set).mockClear()
    await initializeSettingsCompatibility()
    expect(chrome.storage.sync.set).toHaveBeenCalledWith(expect.objectContaining({
      [SETTINGS_COMPATIBILITY_KEY]: expect.objectContaining({ version: current.version, sharesV35Snapshot: true }),
    }), expect.any(Function))
    expect(await getSettings()).toEqual(current)
    expect(fitsSettingsStorageLimit(current)).toBe(true)
    await updateSettings(settings => ({ ...settings, enabled: false }))
    expect(await getSettings()).toEqual({ ...current, enabled: false })
    const edited = await updateSettings(settings => ({
      ...settings, subtitleBackground: 37, subtitleBackgroundCycle: [37, 0], pip: { ...settings.pip, subtitleBackground: 67 },
    }))
    expect(await getSettings()).toEqual(edited)
    expect(edited.seekShortcuts).toEqual(current.seekShortcuts)
    const values = lastWrite()
    expect(values[SETTINGS_COMPATIBILITY_KEY]).toMatchObject({ version: edited.version, sharesV35Snapshot: true })
    expect(values[SETTINGS_STORAGE_KEY]).toMatchObject({ spaceHold: current.holdSpeed, subtitlePractice: current.subtitleNavigation })
    for (const [key, value] of Object.entries(values)) expect(bytes(key, value)).toBeLessThanOrEqual(8192)
    const compact = values[SETTINGS_STORAGE_KEY] as Partial<ShortcutSettings>
    expect(compact).toMatchObject({ version: 33, pip: { subtitleBackground: 'dark' } })
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: { ...compact, theme: 'dark' } })
    expect((await getSettings()).pip.subtitleBackground).toBe(67)
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: { ...compact, pip: { ...compact.pip, subtitleBackground: 'translucent' } } })
    expect(await getSettings()).toEqual({ ...edited, pip: { ...edited.pip, subtitleBackground: 'translucent' } })
    await saveSettings(DEFAULT_SETTINGS)
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('counts compatibility aliases, the storage key and UTF-8 bytes at the sync boundary', async () => {
    await saveSettings(DEFAULT_SETTINGS)
    const functionalBytes = () => bytes(SETTINGS_STORAGE_KEY, lastWrite()[SETTINGS_STORAGE_KEY])
    const boundary = structuredClone(DEFAULT_SETTINGS)
    boundary.bindings.mute.key.key += 'a'.repeat(8192 - functionalBytes())
    await expect(saveSettings(boundary)).resolves.toEqual(boundary)
    expect(functionalBytes()).toBe(8192)
    expect(lastWrite()[SETTINGS_STORAGE_KEY]).toMatchObject({ version: boundary.version })

    // One more byte switches the shared item to v33. Fill the remaining
    // space in that representation before testing the hard sync limit.
    boundary.bindings.mute.key.key += 'a'
    await saveSettings(boundary)
    expect(lastWrite()[SETTINGS_STORAGE_KEY]).toMatchObject({ version: 33 })
    boundary.bindings.mute.key.key += 'a'.repeat(8192 - functionalBytes())
    await expect(saveSettings(boundary)).resolves.toEqual(boundary)
    expect(functionalBytes()).toBe(8192)
    expect(await getSettings()).toEqual(boundary)

    for (const key of [boundary.bindings.mute.key.key + 'a', boundary.bindings.mute.key.key.slice(0, -1) + '界']) {
      const oversized = structuredClone(boundary)
      oversized.bindings.mute.key.key = key
      vi.mocked(chrome.storage.sync.set).mockClear()
      await expect(saveSettings(oversized)).rejects.toThrow('Settings storage is full')
      expect(chrome.storage.sync.set).not.toHaveBeenCalled()
      expect(await getSettings()).toEqual(boundary)
    }
  })

  it('rejects settings above the sync item limit before replacing saved preferences', async () => {
    await saveSettings(DEFAULT_SETTINGS)
    const oversized = structuredClone(DEFAULT_SETTINGS)
    for (let index = 0; index < 12; index += 1) {
      const id = `seek:00000000-0000-4000-8000-${String(index).padStart(12, '0')}` as const
      oversized.seekShortcuts.push({ id, kind: 'relative', value: index + 1 })
      for (const direction of ['backward', 'forward'] as const) {
        oversized.bindings[`${id}-${direction}`] = {
          enabled: true,
          key: { code: `F${index + 1}`, key: `F${index + 1}`, ctrl: false, alt: false, shift: direction === 'forward', meta: false },
        }
      }
    }
    vi.mocked(chrome.storage.sync.set).mockClear()
    await expect(saveSettings(oversized)).rejects.toThrow('Settings storage is full')
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps the legacy hold-speed key for older synced installations', async () => {
    const settings = {
      ...DEFAULT_SETTINGS,
      holdSpeed: { enabled: false, speed: 2.35, showHint: false },
    }

    await saveSettings(settings)

    expect(vi.mocked(chrome.storage.sync.set)).toHaveBeenCalledWith(
      {
        shortcutLegacyPipPresetSelected: true,
        shortcutSettingsCompatibilityV33: expect.objectContaining({ version: 33, holdSpeed: settings.holdSpeed }),
        [UI_STYLE_STORAGE_KEY]: settings.uiStyle,
        [SETTINGS_COMPATIBILITY_KEY]: { ...settings, sharesV35Snapshot: true },
        shortcutSettingsCompatibilityV35: expect.objectContaining({ version: 35, sharesV34Snapshot: true, holdSpeed: settings.holdSpeed }),
        shortcutSettingsCompatibilityV34: expect.objectContaining({
          version: 34, holdSpeed: settings.holdSpeed, secondarySubtitleAppearance: { sizePercent: 100, backgroundOpacityPercent: 0 },
        }),
        [SETTINGS_STORAGE_KEY]: {
          ...settings,
          spaceHold: settings.holdSpeed,
          subtitlePractice: settings.subtitleNavigation,
        },
      },
      expect.any(Function)
    )
  })

  it.each(UI_STYLES)('preserves %s after a legacy write in the browser preview fallback', async uiStyle => {
    vi.stubGlobal('chrome', undefined)
    try {
      localStorage.clear()
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, version: 12, uiStyle: undefined }))
      expect((await getSettings()).uiStyle).toBe('classic')
      await saveSettings({ ...DEFAULT_SETTINGS, uiStyle })
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, version: 12, uiStyle: undefined, enabled: false }))
      expect(await getSettings()).toMatchObject({ enabled: false, uiStyle })
      localStorage.setItem(SETTINGS_STORAGE_KEY, '{broken')
      await expect(getSettings()).rejects.toThrow(SyntaxError)
    } finally {
      localStorage.clear()
      vi.unstubAllGlobals()
    }
  })

})
