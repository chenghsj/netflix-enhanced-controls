import { DEFAULT_SETTINGS, normalizeSettings, parseSettingsForBackup, parseSettingsForRecovery, SHORTCUT_SETTINGS_VERSION } from '@/shared/shortcut-settings'
import type { ShortcutSettings, SubtitleBackgroundPreset, UiStyle } from '@/shared/shortcut-types'
import { isSubtitleBackgroundPercent } from '@/shared/subtitle-background'
import { isUiStyle } from '@/shared/ui-styles'
import { resolveLocalePreference } from '@/shared/browser-locale'
import { getCopy } from '@/shared/i18n'
import { recoverCompatibleSettings, splitBackgroundSettings, splitSecondarySettings } from '@/shared/settings-compatibility'
import { fitsSyncItem, pipSyncPreset, SETTINGS_STORAGE_KEY, settingsForStorage } from '@/shared/settings-storage-format'

export { SETTINGS_STORAGE_KEY }
export const SETTINGS_COMPATIBILITY_KEY = 'shortcutSettingsCompatibilityV35'
const V34_SETTINGS_COMPATIBILITY_KEY = 'shortcutSettingsCompatibilityV34'
const V33_SETTINGS_COMPATIBILITY_KEY = 'shortcutSettingsCompatibilityV33'
const LEGACY_SETTINGS_COMPATIBILITY_KEY = 'shortcutSettingsCompatibility'
const LEGACY_PIP_PRESET_KEY = 'shortcutLegacyPipPresetSelected'
export const UI_STYLE_STORAGE_KEY = 'shortcutUiStyle'
export const UI_STYLE_DEFAULT_KEY = 'shortcutUiStyleDefault'
type StorageValues = Record<string, unknown>
type SettingsSnapshot = {
  functional?: unknown
  compatibility?: unknown
  v34Compatibility?: unknown
  v33Compatibility?: unknown
  legacyCompatibility?: unknown
  legacyPipPreset?: unknown
  selection?: unknown
  syncedDefault?: unknown
  localDefault?: unknown
}
const storageFields = [
  { area: 'sync', key: SETTINGS_STORAGE_KEY, field: 'functional' },
  { area: 'sync', key: SETTINGS_COMPATIBILITY_KEY, field: 'compatibility' },
  { area: 'sync', key: V34_SETTINGS_COMPATIBILITY_KEY, field: 'v34Compatibility' },
  { area: 'sync', key: V33_SETTINGS_COMPATIBILITY_KEY, field: 'v33Compatibility' },
  { area: 'sync', key: LEGACY_SETTINGS_COMPATIBILITY_KEY, field: 'legacyCompatibility' },
  { area: 'sync', key: LEGACY_PIP_PRESET_KEY, field: 'legacyPipPreset' },
  { area: 'sync', key: UI_STYLE_STORAGE_KEY, field: 'selection' },
  { area: 'sync', key: UI_STYLE_DEFAULT_KEY, field: 'syncedDefault' },
  { area: 'local', key: UI_STYLE_DEFAULT_KEY, field: 'localDefault' },
] satisfies { area: 'sync' | 'local'; key: string; field: keyof SettingsSnapshot }[]
const snapshotKeys = storageFields.map(({ field }) => field)
const SYNC_KEYS = storageFields.filter(({ area }) => area === 'sync').map(({ key }) => key)

export type SettingsUpdate = Omit<ShortcutSettings, 'uiStyle'> & { uiStyle?: UiStyle }
type StorageChangeCallback = (settings: SettingsUpdate) => void

const hasChromeStorage = (): boolean =>
  typeof chrome !== 'undefined' && Boolean(chrome.storage?.sync)

const readArea = (area: 'sync' | 'local', keys: string | string[]): Promise<StorageValues> =>
  new Promise((resolve, reject) => {
    chrome.storage[area].get(keys, result => {
      const error = chrome.runtime.lastError?.message
      if (error) reject(new Error(error))
      else resolve(result)
    })
  })

const writeArea = (area: 'sync' | 'local', values: StorageValues): Promise<void> =>
  new Promise((resolve, reject) => {
    chrome.storage[area].set(values, () => {
      const error = chrome.runtime.lastError?.message
      if (error) reject(new Error(error))
      else resolve()
    })
  })

const readSnapshot = async (): Promise<SettingsSnapshot> => {
  if (!hasChromeStorage()) {
    const sync = Object.fromEntries(SYNC_KEYS.map(key => {
      const raw = globalThis.localStorage?.getItem(key)
      return [key, raw ? JSON.parse(raw) : undefined]
    }))
    return {
      functional: sync[SETTINGS_STORAGE_KEY],
      compatibility: sync[SETTINGS_COMPATIBILITY_KEY],
      v34Compatibility: sync[V34_SETTINGS_COMPATIBILITY_KEY],
      v33Compatibility: sync[V33_SETTINGS_COMPATIBILITY_KEY],
      legacyCompatibility: sync[LEGACY_SETTINGS_COMPATIBILITY_KEY],
      legacyPipPreset: sync[LEGACY_PIP_PRESET_KEY],
      selection: sync[UI_STYLE_STORAGE_KEY],
      syncedDefault: sync[UI_STYLE_DEFAULT_KEY],
    }
  }
  const [sync, local] = await Promise.all([
    readArea('sync', SYNC_KEYS),
    readArea('local', UI_STYLE_DEFAULT_KEY),
  ])
  return {
    functional: sync[SETTINGS_STORAGE_KEY],
    compatibility: sync[SETTINGS_COMPATIBILITY_KEY],
    v34Compatibility: sync[V34_SETTINGS_COMPATIBILITY_KEY],
    v33Compatibility: sync[V33_SETTINGS_COMPATIBILITY_KEY],
    legacyCompatibility: sync[LEGACY_SETTINGS_COMPATIBILITY_KEY],
    legacyPipPreset: sync[LEGACY_PIP_PRESET_KEY],
    selection: sync[UI_STYLE_STORAGE_KEY],
    syncedDefault: sync[UI_STYLE_DEFAULT_KEY],
    localDefault: local[UI_STYLE_DEFAULT_KEY],
  }
}

const inlineStyle = (functional: unknown): unknown =>
  functional && typeof functional === 'object' && 'uiStyle' in functional
    ? functional.uiStyle
    : undefined

const styleForRead = (snapshot: SettingsSnapshot): UiStyle | undefined =>
  [snapshot.selection, snapshot.syncedDefault, inlineStyle(snapshot.functional), snapshot.localDefault]
    .find(isUiStyle)

const styleForInitialization = (
  snapshot: SettingsSnapshot,
  reason?: 'install' | 'update'
): UiStyle | undefined => {
  if (isUiStyle(snapshot.syncedDefault)) return undefined
  if (!reason && !isUiStyle(snapshot.localDefault)) return undefined
  let fallback: UiStyle
  if (snapshot.functional == null) {
    fallback = reason === 'install' ? 'neobrutalism' : 'classic'
  } else {
    fallback = normalizeSettings(snapshot.functional).uiStyle
  }
  return [snapshot.selection, inlineStyle(snapshot.functional), snapshot.localDefault, fallback]
    .find(isUiStyle)
}

const pipFallbackForRead = (marker: unknown): SubtitleBackgroundPreset | null => {
  if (marker === true) return null // A legacy client explicitly changed the preset.
  // Earlier v34 saves wrote false or omitted this key.
  return marker === 'dark' || marker === 'none' ? marker : 'translucent'
}

// v33 replaces its compatibility record with normalized settings on every
// save. The projection tag disappears even when the last extra key is deleted.
const isV34Projection = (value: unknown) =>
  value && typeof value === 'object' && 'projectedByV34' in value && value.projectedByV34 === true

// A near-full v33 installation can fit the shared record with aliases but
// exceed the per-item quota on the new snapshot. Keep that snapshot complete
// by omitting repeated binding field names only when necessary.
const encodeCompatibility = (settings: ShortcutSettings) => {
  if (fitsSyncItem(SETTINGS_COMPATIBILITY_KEY, settings)) return settings
  const { bindings, ...rest } = settings
  return { ...rest, bindingRows: Object.entries(bindings).map(([id, b]) => [id, b.enabled, b.key, ...(b.additionalKeys ?? [])]) }
}

const decodeCompatibility = (value: unknown) => {
  if (!value || typeof value !== 'object' || !('bindingRows' in value) || !Array.isArray(value.bindingRows)) return value
  const { bindingRows, ...settings } = value
  if (!bindingRows.every(row => Array.isArray(row) && typeof row[0] === 'string' && row.length >= 3)) return undefined
  const bindings = Object.fromEntries(bindingRows.map(([id, enabled, key, ...additionalKeys]) =>
    [id, additionalKeys.length ? { enabled, key, additionalKeys } : { enabled, key }]))
  return { ...settings, bindings }
}

const compatibilityForRead = (snapshot: SettingsSnapshot) => {
  const { v34Compatibility, v33Compatibility, legacyCompatibility } = snapshot
  let compatibility = decodeCompatibility(snapshot.compatibility) ?? v34Compatibility
  if (!compatibility) return v33Compatibility ?? legacyCompatibility
  const raw = snapshot.functional as Partial<ShortcutSettings> | undefined
  if (raw && (raw.version ?? 1) < 34 && snapshot.compatibility && v34Compatibility && typeof v34Compatibility === 'object' &&
    !('projectedByV35' in v34Compatibility) && parseSettingsForRecovery(v34Compatibility as Record<string, unknown>).ok) {
    compatibility = recoverCompatibleSettings(v34Compatibility, compatibility)
  }
  if (raw && (raw.version ?? 1) < 33 && v33Compatibility && typeof v33Compatibility === 'object' &&
    !isV34Projection(v33Compatibility)) {
    const previous = parseSettingsForBackup(v33Compatibility as Record<string, unknown>)
    if (previous.ok && previous.settingsVersion === 33) {
      // A v33 edit followed by a still older write needs both generations.
      return recoverCompatibleSettings(v33Compatibility, compatibility, pipFallbackForRead(snapshot.legacyPipPreset))
    }
  }
  return compatibility
}

const decodeSyncSettings = (raw: unknown) => {
  const settings = raw as Partial<ShortcutSettings> | undefined
  const pip = settings?.pip
  if ((settings?.version ?? 1) < 34 || !pip || typeof pip !== 'object' || !('customBackgroundPercent' in pip)) return raw
  const percent = pip.customBackgroundPercent
  if (!isSubtitleBackgroundPercent(percent) || pip.subtitleBackground !== pipSyncPreset(percent)) return raw
  return { ...settings, pip: { ...pip, subtitleBackground: percent } }
}

const projectSettings = (snapshot: SettingsSnapshot): ShortcutSettings => {
  const settings = recoverCompatibleSettings(
    decodeSyncSettings(snapshot.functional) ?? DEFAULT_SETTINGS,
    compatibilityForRead(snapshot),
    pipFallbackForRead(snapshot.legacyPipPreset),
  )
  const style = styleForRead(snapshot)
  return style ? { ...settings, uiStyle: style } : settings
}

const watchSnapshotChanges = (callback: (changes: SettingsSnapshot) => void): (() => void) => {
  if (!hasChromeStorage() || !chrome.storage.onChanged) return () => undefined
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    const changed: SettingsSnapshot = {}
    for (const { area: storageArea, key, field } of storageFields) {
      if (area === storageArea && changes[key]) changed[field] = changes[key].newValue
    }
    // A second legacy edit may arrive before the worker's flag reaches this tab.
    if (area === 'sync' && legacyPipChanged(changes)) changed.legacyPipPreset = true
    if (snapshotKeys.some(key => key in changed)) callback(changed)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

const withStableSnapshot = async <T>(consumeSnapshot: (snapshot: SettingsSnapshot) => T | Promise<T>): Promise<T> => {
  let revision = 0
  const unsubscribe = watchSnapshotChanges(() => { revision += 1 })
  try {
    for (;;) {
      const readRevision = revision
      const snapshot = await readSnapshot()
      if (readRevision !== revision) continue
      return consumeSnapshot(snapshot)
    }
  } finally {
    unsubscribe()
  }
}

export const getSettings = (): Promise<ShortcutSettings> => withStableSnapshot(projectSettings)

// Bootstrap defaults never write the selection key, even if initialization races a user edit.
export const initializeUiStyleDefault = async (reason?: 'install' | 'update'): Promise<void> => {
  const snapshot = await readSnapshot()
  const style = styleForInitialization(snapshot, reason)
  if (!style) return
  // Retain provenance locally so a failed sync write can be retried after worker restart.
  await writeArea('local', { [UI_STYLE_DEFAULT_KEY]: style })
  await writeArea('sync', { [UI_STYLE_DEFAULT_KEY]: style })
}

const fullSyncRecord = (settings: ShortcutSettings) => {
  const percent = settings.pip.subtitleBackground
  return settingsForStorage(typeof percent === 'number' ? {
    ...settings, pip: { ...settings.pip, subtitleBackground: pipSyncPreset(percent), customBackgroundPercent: percent },
  } : settings)
}

const settingsStorageValues = (settings: ShortcutSettings) => {
  // Near the limit, keep the legacy aliases and recover v34 fields from the
  // complete snapshot written in the same call.
  const shared = splitBackgroundSettings(settings).settings
  const full = fullSyncRecord(settings)
  const compact = !fitsSyncItem(SETTINGS_STORAGE_KEY, full)
  const values = {
    [SETTINGS_STORAGE_KEY]: compact ? settingsForStorage(shared) : full,
    [SETTINGS_COMPATIBILITY_KEY]: encodeCompatibility(settings),
    [V34_SETTINGS_COMPATIBILITY_KEY]: { ...splitSecondarySettings(settings).settings, projectedByV35: true },
    [V33_SETTINGS_COMPATIBILITY_KEY]: { ...shared, projectedByV34: true },
    [UI_STYLE_STORAGE_KEY]: settings.uiStyle,
    // Record intent on the writing device. Sync can coalesce an offline
    // round trip into the same preset that previously represented a number.
    [LEGACY_PIP_PRESET_KEY]: typeof settings.pip.subtitleBackground === 'number' ? shared.pip.subtitleBackground : true,
  }
  return Object.entries(values).every(([key, value]) => fitsSyncItem(key, value)) ? values : null
}

export const fitsSettingsStorageLimit = (settings: ShortcutSettings): boolean =>
  settingsStorageValues(normalizeSettings(settings)) !== null

const legacyPipSelection = (raw: unknown) => {
  const settings = raw as Partial<ShortcutSettings> | undefined
  const preset = settings?.pip?.subtitleBackground
  if (typeof settings?.version !== 'number' || settings.version >= 34) return undefined
  return preset === 'translucent' || preset === 'none' || preset === 'dark' ? preset : undefined
}

// Sync can deliver the shared record separately from its metadata. Both v33
// and compact v34 write version 33 there, but only v33 writes an untagged
// v33 snapshot. Earlier versions only have the shared record in common.
const legacyPipChanged = (changes: Record<string, chrome.storage.StorageChange>) => {
  if (changes[SETTINGS_COMPATIBILITY_KEY] || changes[LEGACY_PIP_PRESET_KEY]) return false
  const previous = changes[V33_SETTINGS_COMPATIBILITY_KEY]
  const functional = changes[SETTINGS_STORAGE_KEY]
  const change = previous ?? functional
  if (!change || isV34Projection(change.newValue)) return false
  if (!previous && (functional.newValue as Partial<ShortcutSettings> | undefined)?.version === 33) return false
  const selected = legacyPipSelection(change.newValue)
  const before = ((change.oldValue ?? functional?.oldValue) as Partial<ShortcutSettings> | undefined)?.pip?.subtitleBackground
  if (!selected || before === undefined) return false
  return selected !== (typeof before === 'number' ? 'translucent' : before)
}

export const trackLegacyPipSelection = () => {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' || !legacyPipChanged(changes)) return
    void writeArea('sync', { [LEGACY_PIP_PRESET_KEY]: true }).catch(error => {
      console.error('Unable to preserve the legacy PiP background choice', error)
    })
  })
}

// Seed or upgrade protection without discarding preferences retained for older clients.
// Never rewrite the shared object or classify an empty installation here.
export const initializeSettingsCompatibility = (): Promise<void> => withStableSnapshot(async snapshot => {
  const raw = decodeSyncSettings(snapshot.functional)
  if (!raw || typeof raw !== 'object') return
  const saved = decodeCompatibility(snapshot.compatibility)
  if (saved && typeof saved === 'object' && 'version' in saved && typeof saved.version === 'number') {
    if (saved.version > SHORTCUT_SETTINGS_VERSION) return
    if (saved.version === SHORTCUT_SETTINGS_VERSION) {
      const current = parseSettingsForBackup(saved as Record<string, unknown>)
      if (current.ok) {
        const selected = legacyPipSelection(raw)
        const fallback = pipFallbackForRead(snapshot.legacyPipPreset)
        const percent = current.settings.pip.subtitleBackground
        if (hasChromeStorage() && selected && fallback && selected !== fallback && typeof percent === 'number') {
          // The worker may start between deliveries. A stale shared record
          // cannot prove intent for compact saves. The legacy change listener
          // still detects an actual switch back to the projected preset.
          if (typeof snapshot.legacyPipPreset === 'string' && fallback !== pipSyncPreset(percent)) return
          if (!fitsSyncItem(SETTINGS_STORAGE_KEY, fullSyncRecord(current.settings))) return
          await writeArea('sync', { [LEGACY_PIP_PRESET_KEY]: true })
        }
        return
      }
    }
  }
  const parsed = parseSettingsForRecovery(raw as Record<string, unknown>)
  if (!parsed.ok) return
  const settings = encodeCompatibility(recoverCompatibleSettings(raw, compatibilityForRead(snapshot), pipFallbackForRead(snapshot.legacyPipPreset)))
  if (!fitsSyncItem(SETTINGS_COMPATIBILITY_KEY, settings)) return
  if (hasChromeStorage()) await writeArea('sync', { [SETTINGS_COMPATIBILITY_KEY]: settings })
  else globalThis.localStorage?.setItem(SETTINGS_COMPATIBILITY_KEY, JSON.stringify(settings))
})

const persistSettings = async (settings: ShortcutSettings): Promise<ShortcutSettings> => {
  const normalized = normalizeSettings(settings)
  const values = settingsStorageValues(normalized)
  if (!values) {
    throw new Error(getCopy(resolveLocalePreference(normalized.locale)).settingsStorageFull)
  }
  if (!hasChromeStorage()) {
    for (const [key, value] of Object.entries(values)) {
      globalThis.localStorage?.setItem(key, JSON.stringify(value))
    }
  } else {
    await writeArea('sync', values)
  }
  return normalized
}

let settingsWriteQueue: Promise<void> = Promise.resolve()

const enqueueSettingsWrite = (write: () => Promise<ShortcutSettings>): Promise<ShortcutSettings> => {
  const result = settingsWriteQueue.then(write)
  settingsWriteQueue = result.then(() => undefined, () => undefined)
  return result
}

export const updateSettings = (
  updater: (current: ShortcutSettings) => ShortcutSettings
): Promise<ShortcutSettings> => enqueueSettingsWrite(() =>
  withStableSnapshot(snapshot => persistSettings(updater(projectSettings(snapshot))))
)

export const saveSettings = (settings: ShortcutSettings): Promise<ShortcutSettings> =>
  enqueueSettingsWrite(() => persistSettings(settings))

type SettingsObservation = { ready: Promise<void>; unsubscribe: () => void }

const createSettingsObservation = (
  callback: StorageChangeCallback,
  emitInitial: boolean
): SettingsObservation => {
  if (!emitInitial && (!hasChromeStorage() || !chrome.storage.onChanged)) {
    return { ready: Promise.resolve(), unsubscribe: () => undefined }
  }
  const snapshot: SettingsSnapshot = {}
  const changedSinceSubscribe = new Set<keyof SettingsSnapshot>()
  let active = true
  let hydrated = false
  let pendingChange = false
  let delivered: SettingsUpdate | undefined
  const emit = () => {
    if (!active) return
    pendingChange = false
    const { uiStyle, ...functional } = projectSettings(snapshot)
    delivered = hydrated || isUiStyle(snapshot.selection)
      ? { ...functional, uiStyle }
      : functional
    callback(delivered)
  }
  const stopWatching = watchSnapshotChanges(changes => {
    if (!active) return
    for (const key of snapshotKeys) {
      if (!(key in changes)) continue
      snapshot[key] = changes[key]
      changedSinceSubscribe.add(key)
    }
    // Deliver each functional snapshot immediately, including a rapid off/on pair.
    if ('functional' in snapshot) emit()
    else pendingChange = true
  })
  const ready = readSnapshot().then(initial => {
    if (!active) return
    for (const key of snapshotKeys) {
      if (key in initial && !changedSinceSubscribe.has(key)) snapshot[key] = initial[key]
    }
    hydrated = true
    const current = projectSettings(snapshot)
    if (emitInitial || pendingChange || (delivered && (
      delivered.uiStyle !== current.uiStyle || JSON.stringify(normalizeSettings(delivered)) !== JSON.stringify(current)
    ))) emit()
  }, error => {
    if (emitInitial) throw error
    if (active) console.error('Unable to load settings subscription', error)
  })
  return {
    ready,
    unsubscribe: () => {
      active = false
      stopWatching()
    },
  }
}

export const observeSettings = (callback: StorageChangeCallback): SettingsObservation =>
  createSettingsObservation(callback, true)

export const subscribeSettings = (callback: StorageChangeCallback): (() => void) => {
  const observation = createSettingsObservation(callback, false)
  void observation.ready.catch(error => {
    console.error('Unable to deliver settings subscription', error)
  })
  return observation.unsubscribe
}
