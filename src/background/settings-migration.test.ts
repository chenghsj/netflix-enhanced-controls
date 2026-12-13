import { describe, expect, it, vi } from 'vitest'

import { registerSettingsMigration } from '@/background/settings-migration'
import {
  getSettings, saveSettings, observeSettings, initializeSettingsCompatibility, trackLegacyPipSelection,
  SETTINGS_STORAGE_KEY, SETTINGS_COMPATIBILITY_KEY, UI_STYLE_DEFAULT_KEY,
} from '@/shared/storage'
import { DEFAULT_SETTINGS } from '@/shared/shortcut-settings'
import legacy from '@/shared/fixtures/settings-v0.6.8.json'
import { nearLimitSettings } from '@/shared/fixtures/near-limit-settings'

const install = (reason: 'install' | 'update') => {
  vi.mocked(chrome.runtime.onInstalled.addListener).mock.calls.at(-1)?.[0]({
    reason, previousVersion: '0.6.4',
  } as chrome.runtime.InstalledDetails)
}

describe('appearance migration lifecycle', () => {
  it.each(['metadata', 'settings'])('retains compact numeric PiP opacity when sync delivers %s first', async first => {
    const current = nearLimitSettings(72)
    await saveSettings(current)
    const values = vi.mocked(chrome.storage.sync.set).mock.calls.at(-1)![0] as Record<string, unknown>
    const { [SETTINGS_STORAGE_KEY]: shared, ...metadata } = values
    expect(shared).toMatchObject({ version: 33, pip: { subtitleBackground: 'dark' } })
    await saveSettings({ ...current, pip: { ...current.pip, subtitleBackground: 24 } })
    trackLegacyPipSelection()
    const deliver = vi.fn()
    const observation = observeSettings(deliver)
    await observation.ready
    try {
      const functional = { [SETTINGS_STORAGE_KEY]: shared }
      await chrome.storage.sync.set(first === 'metadata' ? metadata : functional)
      await initializeSettingsCompatibility()
      await chrome.storage.sync.set(first === 'metadata' ? functional : metadata)
      await initializeSettingsCompatibility()
      expect(await getSettings()).toEqual(current)
      expect(deliver).toHaveBeenLastCalledWith(current)
    } finally {
      observation.unsubscribe()
    }
  })

  it.each([32, 33])('does not classify a stale v%i theme edit as a preset choice during a split sync', async version => {
    const current = nearLimitSettings(72)
    await saveSettings(current)
    const values = vi.mocked(chrome.storage.sync.set).mock.calls.at(-1)![0] as Record<string, unknown>
    await saveSettings({ ...current, pip: { ...current.pip, subtitleBackground: 24 } })
    const previous = vi.mocked(chrome.storage.sync.set).mock.calls.at(-1)![0] as Record<string, unknown>
    const { projectedByV34, ...shared } = previous.shortcutSettingsCompatibilityV33 as Record<string, unknown>
    expect(projectedByV34).toBe(true)
    const older = { ...shared, theme: 'dark', version }
    await chrome.storage.sync.set({
      [SETTINGS_STORAGE_KEY]: older,
      [version === 33 ? 'shortcutSettingsCompatibilityV33' : 'shortcutSettingsCompatibility']: older,
    })
    trackLegacyPipSelection()
    for (const key of ['shortcutLegacyPipPresetSelected', SETTINGS_COMPATIBILITY_KEY, 'shortcutSettingsCompatibilityV33', SETTINGS_STORAGE_KEY]) {
      await chrome.storage.sync.set({ [key]: values[key] })
      await initializeSettingsCompatibility()
    }
    expect(await getSettings()).toEqual(current)
  })

  it.each([[18, 'none'], [72, 'dark']] as const)('keeps %i%% on a theme edit and honors a return to %s', async (opacity, preset) => {
    const current = { ...DEFAULT_SETTINGS, subtitleBackground: 38, pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: opacity } }
    await saveSettings(current)
    expect(vi.mocked(chrome.storage.sync.set).mock.calls.at(-1)![0]).toMatchObject({
      [SETTINGS_STORAGE_KEY]: { pip: { subtitleBackground: preset } },
    })
    registerSettingsMigration()
    const deliver = vi.fn()
    const observation = observeSettings(deliver)
    await observation.ready
    const legacyWrite = (subtitleBackground: string) => {
      const settings = {
        ...DEFAULT_SETTINGS, version: 33, theme: 'dark', pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground },
        bindings: Object.fromEntries(Object.entries(DEFAULT_SETTINGS.bindings).filter(([id]) => id !== 'cycleSubtitleBackground')),
        subtitleBackground: undefined, subtitleBackgroundCycle: undefined,
      }
      chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: settings, shortcutSettingsCompatibilityV33: settings })
    }
    try {
      legacyWrite(preset) // v33 changed only the theme
      expect(await getSettings()).toMatchObject({ theme: 'dark', pip: { subtitleBackground: opacity } })
      legacyWrite('translucent')
      expect((await getSettings()).pip.subtitleBackground).toBe('translucent')
      expect(deliver).toHaveBeenLastCalledWith(expect.objectContaining({
        pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: 'translucent' }, subtitleBackground: 38,
      }))
      legacyWrite(preset)
      expect((await getSettings()).pip.subtitleBackground).toBe(preset)
      await saveSettings(current)
      legacyWrite(preset)
      expect((await getSettings()).pip.subtitleBackground).toBe(opacity)
    } finally {
      observation.unsubscribe()
    }
  })

  it('remembers a preset already selected on v33 when the worker starts', async () => {
    const saved = { ...DEFAULT_SETTINGS, pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: 72 } }
    await saveSettings(saved)
    const previous = { ...DEFAULT_SETTINGS, version: 33, pip: { ...DEFAULT_SETTINGS.pip, subtitleBackground: 'none' } }
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: previous })
    await initializeSettingsCompatibility()
    await chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: { ...previous, pip: { ...previous.pip, subtitleBackground: 'dark' } } })
    expect((await getSettings()).pip.subtitleBackground).toBe('dark')
  })

  it('seeds protection when first loading legacy settings and preserves a later new-client save', async () => {
    chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: legacy.settings })
    registerSettingsMigration()
    await vi.waitFor(() => expect(chrome.storage.sync.set).toHaveBeenCalledWith(
      { [SETTINGS_COMPATIBILITY_KEY]: expect.objectContaining({ version: DEFAULT_SETTINGS.version }),
        shortcutSettingsCompatibilityV35: expect.objectContaining({ version: 35, sharesV34Snapshot: true }),
        shortcutSettingsCompatibilityV34: expect.objectContaining({ version: 34 }) }, expect.any(Function),
    ))
    await saveSettings({ ...DEFAULT_SETTINGS, autoNextEpisode: true })
    chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: legacy.settings })
    vi.mocked(chrome.storage.sync.set).mockClear()
    registerSettingsMigration()
    await vi.waitFor(async () => expect((await getSettings()).autoNextEpisode).toBe(true))
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
  })

  it('protects existing current preferences on first startup without replacing the shared object', async () => {
    const settings = { ...DEFAULT_SETTINGS, autoNextEpisode: true }
    chrome.storage.sync.set({ [SETTINGS_STORAGE_KEY]: settings })
    vi.mocked(chrome.storage.sync.set).mockClear()
    registerSettingsMigration()
    await vi.waitFor(() => expect(chrome.storage.sync.set).toHaveBeenCalledWith(
      { [SETTINGS_COMPATIBILITY_KEY]: { ...settings, sharesV35Snapshot: true },
        shortcutSettingsCompatibilityV35: expect.objectContaining({ version: 35, sharesV34Snapshot: true }),
        shortcutSettingsCompatibilityV34: expect.objectContaining({ version: 34 }) }, expect.any(Function),
    ))
    expect(await getSettings()).toEqual(settings)
  })
  it.each(['install', 'update'] as const)('initializes %s without requesting permissions or changing functional settings', async reason => {
    registerSettingsMigration()
    install(reason)
    await vi.waitFor(async () => expect((await getSettings()).uiStyle).toBe(reason === 'install' ? 'neobrutalism' : 'classic'))
    expect(chrome.storage.sync.set).toHaveBeenCalledWith({ [UI_STYLE_DEFAULT_KEY]: reason === 'install' ? 'neobrutalism' : 'classic' }, expect.any(Function))
    expect(chrome.permissions.request).not.toHaveBeenCalled()
    expect(chrome.runtime.openOptionsPage).not.toHaveBeenCalled()
    expect(chrome.tabs.create).not.toHaveBeenCalled()
  })

  it('does not classify unknown empty storage on ordinary worker startup', async () => {
    registerSettingsMigration()
    await vi.waitFor(() => expect(chrome.storage.local.get).toHaveBeenCalled())
    expect(chrome.storage.local.set).not.toHaveBeenCalled()
    expect(chrome.storage.sync.set).not.toHaveBeenCalled()
  })
})
