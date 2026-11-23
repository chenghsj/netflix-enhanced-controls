import { DEFAULT_PIP_SETTINGS, normalizeSettings, parseSettingsForBackup, SHORTCUT_SETTINGS_VERSION } from '@/shared/shortcut-settings'
import { BACKGROUND_FEATURE, SECONDARY_FEATURE, splitBackgroundSettings } from '@/shared/settings-compatibility'
import { fitsSyncItem, pipSyncPreset, SETTINGS_STORAGE_KEY, settingsForStorage } from '@/shared/settings-storage-format'
import { isSubtitleBackgroundPercent } from '@/shared/subtitle-background'
import type { ShortcutSettings } from '@/shared/shortcut-types'

// Keep the original format ID so backups work across the rename.
export const SETTINGS_BACKUP_FORMAT = 'netflix-shortcut-override-settings'
export const SETTINGS_BACKUP_FORMAT_VERSION = 1

export type SettingsBackup = {
  format: typeof SETTINGS_BACKUP_FORMAT
  formatVersion: typeof SETTINGS_BACKUP_FORMAT_VERSION
  exportedAt: string
  extensionVersion: string
  settings: ShortcutSettings
}

export type ParsedSettingsBackup = {
  exportedAt: string
  extensionVersion: string
  formatVersion: number
  settingsVersion: number
  settings: ShortcutSettings
}

export type SettingsBackupParseErrorCode =
  | 'invalidJson'
  | 'invalidRoot'
  | 'wrongFormat'
  | 'unsupportedFormatVersion'
  | 'invalidMetadata'
  | 'missingSettings'
  | 'invalidSettingsVersion'
  | 'invalidSettings'
  | 'unsupportedSettingsVersion'

export type SettingsBackupParseResult =
  | { ok: true; value: ParsedSettingsBackup }
  | { ok: false; error: SettingsBackupParseErrorCode }

type CreateSettingsBackupOptions = {
  extensionVersion: string
  exportedAt?: Date
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

const isCanonicalIsoTimestamp = (value: unknown): value is string => {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)
  ) {
    return false
  }

  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value
}

export const createSettingsBackup = (
  settings: ShortcutSettings,
  { extensionVersion, exportedAt = new Date() }: CreateSettingsBackupOptions
): SettingsBackup => ({
  format: SETTINGS_BACKUP_FORMAT,
  formatVersion: SETTINGS_BACKUP_FORMAT_VERSION,
  exportedAt: exportedAt.toISOString(),
  extensionVersion,
  settings: normalizeSettings(settings),
})

// v0.7.5 adds its aliases on import. Keep its usual Translucent fallback
// unless only the shorter sync preset will fit.
const fitsTranslucent = (base: Record<string, unknown>, pip: Record<string, unknown>) =>
  fitsSyncItem(SETTINGS_STORAGE_KEY, settingsForStorage({
    ...base, pip: { ...pip, subtitleBackground: DEFAULT_PIP_SETTINGS.subtitleBackground },
  }))

export const serializeSettingsBackup = (backup: SettingsBackup): string => {
  if (backup.settings.version !== SHORTCUT_SETTINGS_VERSION) return `${JSON.stringify(backup, null, 2)}\n`
  const { settings, subtitleBackgroundV34, secondarySubtitlesV35 } = splitBackgroundSettings(backup.settings)
  if (subtitleBackgroundV34.pip !== null && fitsTranslucent(settings, settings.pip)) {
    settings.pip.subtitleBackground = DEFAULT_PIP_SETTINGS.subtitleBackground
  }
  return `${JSON.stringify({ ...backup, settings, subtitleBackgroundV34, secondarySubtitlesV35 }, null, 2)}\n`
}

const restoreBackgroundSettings = (base: Record<string, unknown>, extra: unknown) => {
  if (base.version !== 33 || !isRecord(extra) || !isRecord(base.bindings) || !isRecord(base.pip) ||
    !Array.isArray(base.hiddenFeatures) || base.hiddenFeatures.includes(BACKGROUND_FEATURE) ||
    'cycleSubtitleBackground' in base.bindings || 'subtitleBackground' in base || 'subtitleBackgroundCycle' in base) return null
  const { hiddenIndex, pip } = extra
  if (typeof hiddenIndex !== 'number' || !Number.isInteger(hiddenIndex) ||
    hiddenIndex < -1 || hiddenIndex > base.hiddenFeatures.length) return null
  const preset = base.pip.subtitleBackground
  if (typeof preset !== 'string') return null
  if (pip !== null) {
    if (!isSubtitleBackgroundPercent(pip)) return null
    if (preset !== DEFAULT_PIP_SETTINGS.subtitleBackground &&
      (preset !== pipSyncPreset(pip) || fitsTranslucent(base, base.pip))) return null
  }
  const hiddenFeatures = [...base.hiddenFeatures]
  if (hiddenIndex >= 0) hiddenFeatures.splice(hiddenIndex, 0, BACKGROUND_FEATURE)
  return {
    ...base, version: 34, hiddenFeatures,
    bindings: { ...base.bindings, cycleSubtitleBackground: extra.binding },
    subtitleBackground: extra.background,
    subtitleBackgroundCycle: extra.cycle,
    pip: pip === null ? base.pip : { ...base.pip, subtitleBackground: pip },
  }
}

const restoreSecondarySettings = (base: Record<string, unknown>, extra: unknown) => {
  if (base.version !== 34 || !isRecord(extra) || !isRecord(base.bindings) || !Array.isArray(base.hiddenFeatures) ||
    base.hiddenFeatures.includes(SECONDARY_FEATURE) || 'toggleSecondarySubtitles' in base.bindings ||
    'secondarySubtitleAppearance' in base || 'secondarySubtitlesEnabled' in base || 'secondarySubtitleLanguage' in base) return null
  const { hiddenIndex, version } = extra
  if (typeof version !== 'number' || version < 35 || typeof hiddenIndex !== 'number' ||
    !Number.isInteger(hiddenIndex) || hiddenIndex < -1 || hiddenIndex > base.hiddenFeatures.length) return null
  const hiddenFeatures = [...base.hiddenFeatures]
  if (hiddenIndex >= 0) hiddenFeatures.splice(hiddenIndex, 0, SECONDARY_FEATURE)
  return {
    ...base, version, hiddenFeatures, secondarySubtitlesEnabled: extra.enabled,
    secondarySubtitleLanguage: extra.language, secondarySubtitleAppearance: extra.appearance,
    bindings: { ...base.bindings, toggleSecondarySubtitles: extra.binding },
  }
}

export const getSettingsBackupFilename = (exportedAt: Date): string =>
  `netflix-enhanced-controls-settings-${exportedAt.toISOString().slice(0, 10)}.json`

export const parseSettingsBackup = (source: string): SettingsBackupParseResult => {
  let parsed: unknown

  try {
    parsed = JSON.parse(source)
  } catch {
    return { ok: false, error: 'invalidJson' }
  }

  if (!isRecord(parsed)) return { ok: false, error: 'invalidRoot' }
  if (parsed.format !== SETTINGS_BACKUP_FORMAT) {
    return { ok: false, error: 'wrongFormat' }
  }
  if (parsed.formatVersion !== SETTINGS_BACKUP_FORMAT_VERSION) {
    return { ok: false, error: 'unsupportedFormatVersion' }
  }
  if (
    !isCanonicalIsoTimestamp(parsed.exportedAt) ||
    typeof parsed.extensionVersion !== 'string' ||
    parsed.extensionVersion.trim().length === 0
  ) {
    return { ok: false, error: 'invalidMetadata' }
  }
  if (!isRecord(parsed.settings)) {
    return { ok: false, error: 'missingSettings' }
  }

  let raw: Record<string, unknown> | null = 'subtitleBackgroundV34' in parsed
    ? restoreBackgroundSettings(parsed.settings, parsed.subtitleBackgroundV34)
    : parsed.settings
  if (raw && 'secondarySubtitlesV35' in parsed) raw = restoreSecondarySettings(raw, parsed.secondarySubtitlesV35)
  if (!raw) return { ok: false, error: 'invalidSettings' }
  const result = parseSettingsForBackup(raw)
  if (!result.ok) return result
  const { settingsVersion, settings } = result

  return {
    ok: true,
    value: {
      exportedAt: parsed.exportedAt,
      extensionVersion: parsed.extensionVersion,
      formatVersion: parsed.formatVersion,
      settingsVersion,
      settings,
    },
  }
}
