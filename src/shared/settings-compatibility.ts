import { getBrowserCapabilities, isShortcutSupported } from './browser-capabilities'
import { DEFAULT_SETTINGS, LEGACY_PICTURE_IN_PICTURE_BINDING, normalizeSettings, parseSettingsForRecovery } from './shortcut-settings'
import { DEFAULT_KEY_BINDINGS, getBindingKeys, isKeyBinding, keyBindingsEqual } from './shortcut-bindings'
import { createShortcutCatalog } from './shortcut-catalog'
import { DEFAULT_SUBTITLE_NAVIGATION_BINDINGS } from './subtitle-navigation'
import { pipSyncPreset } from './settings-storage-format'
import { SUBTITLE_NAVIGATION_ACTIONS, type BuiltinShortcutAction, type KeyBinding, type ShortcutAction, type ShortcutSettings, type SubtitleBackgroundPreset } from './shortcut-types'

// Pre-v27 defaults that differ from the current defaults.
const PRE_V27_KEY_DEFAULTS: Partial<Record<BuiltinShortcutAction, KeyBinding>> = {
  pictureInPicture: { code: 'KeyP', key: 'P', ctrl: false, alt: false, shift: true, meta: false },
  previousEpisode: { code: 'KeyP', key: 'p', ctrl: true, alt: false, shift: false, meta: false },
  nextEpisode: { code: 'KeyN', key: 'n', ctrl: true, alt: false, shift: false, meta: false },
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value)

export const SECONDARY_FEATURE = 'general:toggleSecondarySubtitles'
export const BACKGROUND_FEATURE = 'general:cycleSubtitleBackground'

export const splitSecondarySettings = (settings: ShortcutSettings) => {
  const { secondarySubtitlesEnabled, secondarySubtitleLanguage, secondarySubtitleAppearance, bindings, hiddenFeatures, ...shared } = settings
  const { toggleSecondarySubtitles, ...sharedBindings } = bindings
  return {
    settings: {
      ...shared, version: 34, bindings: sharedBindings,
      hiddenFeatures: hiddenFeatures.filter(id => id !== SECONDARY_FEATURE),
    },
    secondarySubtitlesV35: {
      version: settings.version, enabled: secondarySubtitlesEnabled, language: secondarySubtitleLanguage,
      appearance: secondarySubtitleAppearance, binding: toggleSecondarySubtitles,
      hiddenIndex: hiddenFeatures.indexOf(SECONDARY_FEATURE),
    },
  }
}

// The same v33 fields are used by compact sync records and older backup readers.
export const splitBackgroundSettings = (settings: ShortcutSettings) => {
  const { settings: primary, secondarySubtitlesV35 } = splitSecondarySettings(settings)
  const { subtitleBackground, subtitleBackgroundCycle, bindings, pip, hiddenFeatures, ...shared } = primary
  const { cycleSubtitleBackground, ...sharedBindings } = bindings
  const customPip = typeof pip.subtitleBackground === 'number' ? pip.subtitleBackground : null
  return {
    settings: {
      ...shared, version: 33, bindings: sharedBindings,
      hiddenFeatures: hiddenFeatures.filter(id => id !== BACKGROUND_FEATURE),
      pip: customPip === null ? pip : { ...pip, subtitleBackground: pipSyncPreset(customPip) },
    },
    secondarySubtitlesV35,
    subtitleBackgroundV34: {
      background: subtitleBackground,
      cycle: subtitleBackgroundCycle,
      binding: cycleSubtitleBackground,
      hiddenIndex: hiddenFeatures.indexOf(BACKGROUND_FEATURE),
      pip: customPip,
    },
  }
}

// Older clients replace the shared object and omit fields they cannot represent.
// Restore only those missing fields; shared preferences still follow their edits.
const restoreMissingFields = (raw: unknown, normalized: unknown, saved: unknown, version: number): unknown => {
  if (raw === undefined) return saved
  if (!isRecord(raw) || !isRecord(normalized) || !isRecord(saved)) return normalized
  const restored = { ...normalized }
  for (const [key, value] of Object.entries(saved)) {
    // v33+ drops the optional list when the user removes the last extra key.
    // Entirely unknown actions still recover their complete binding above.
    if (version >= 33 && key === 'additionalKeys') continue
    restored[key] = restoreMissingFields(raw[key], normalized[key], value, version)
  }
  return restored
}

export const recoverCompatibleSettings = (
  raw: unknown, saved: unknown, legacyPipFallback: SubtitleBackgroundPreset | null = 'translucent',
): ShortcutSettings => {
  const normalized = normalizeSettings(raw)
  if (!isRecord(raw) || !isRecord(saved)) return normalized
  const version = typeof raw.version === 'number' ? raw.version : 1
  if (typeof saved.version !== 'number' || version >= saved.version) return normalized
  const parsed = parseSettingsForRecovery(saved)
  if (!parsed.ok) return normalized
  const retained = parsed.settings
  const canonicalRaw = {
    ...raw,
    holdSpeed: raw.holdSpeed ?? raw.spaceHold ??
      (isRecord(raw.speed) && raw.speed.hold !== undefined ? { speed: raw.speed.hold } : undefined),
    subtitleNavigation: raw.subtitleNavigation ?? (version < 14 ? raw.subtitlePractice : undefined),
  }
  const restored = restoreMissingFields(canonicalRaw, normalized, retained, version) as ShortcutSettings

  // Old clients normalize unsupported values to defaults rather than omitting them.
  if (version < 24) {
    if (typeof retained.subtitleSize === 'number' && restored.subtitleSize === DEFAULT_SETTINGS.subtitleSize) {
      restored.subtitleSize = retained.subtitleSize
    }
    if (typeof retained.pip.subtitleSize === 'number' && restored.pip.subtitleSize === DEFAULT_SETTINGS.pip.subtitleSize) {
      restored.pip.subtitleSize = retained.pip.subtitleSize
    }
  }
  if (version < 34 && typeof retained.pip.subtitleBackground === 'number' &&
    restored.pip.subtitleBackground === legacyPipFallback) {
    restored.pip.subtitleBackground = retained.pip.subtitleBackground
  }
  // v30–33 write a complete visibility list, filtering out unknown actions.
  if (version < 34 && retained.hiddenFeatures.includes(BACKGROUND_FEATURE) && !restored.hiddenFeatures.includes(BACKGROUND_FEATURE)) {
    restored.hiddenFeatures = [...restored.hiddenFeatures, BACKGROUND_FEATURE]
  }
  const rawBindings = isRecord(raw.bindings) ? raw.bindings : {}
  if (!('toggleSecondarySubtitles' in rawBindings) && retained.hiddenFeatures.includes(SECONDARY_FEATURE) &&
    !restored.hiddenFeatures.includes(SECONDARY_FEATURE)) {
    restored.hiddenFeatures = [...restored.hiddenFeatures, SECONDARY_FEATURE]
  }
  if (version < 27) {
    for (const [action, binding] of Object.entries(restored.bindings)) {
      if (retained.bindings[action as ShortcutAction]?.key !== null) continue
      const builtin = action as BuiltinShortcutAction
      const defaultKey = DEFAULT_KEY_BINDINGS[builtin]
      const legacyDefault = version < 2 && action === 'pictureInPicture'
        ? LEGACY_PICTURE_IN_PICTURE_BINDING
        : PRE_V27_KEY_DEFAULTS[builtin] ?? defaultKey
      const rawBinding = rawBindings[action]
      const rawKey = isRecord(rawBinding) ? rawBinding.key : undefined
      const usedFallback = isKeyBinding(rawKey)
        ? keyBindingsEqual(rawKey, legacyDefault)
        : keyBindingsEqual(binding.key, defaultKey)
      if (usedFallback) binding.key = null
    }
    for (const action of SUBTITLE_NAVIGATION_ACTIONS) {
      const fallback = action === 'replay' ? DEFAULT_KEY_BINDINGS.skipIntro : DEFAULT_SUBTITLE_NAVIGATION_BINDINGS[action].key
      if (retained.subtitleNavigation.bindings[action].key === null &&
        keyBindingsEqual(restored.subtitleNavigation.bindings[action].key, fallback)) {
        restored.subtitleNavigation.bindings[action].key = null
      }
    }
  }
  const rawSubtitles = isRecord(canonicalRaw.subtitleNavigation) && isRecord(canonicalRaw.subtitleNavigation.bindings)
    ? canonicalRaw.subtitleNavigation.bindings : {}
  const bindings = [
    ...Object.entries(restored.bindings).map(([action, binding]) => ({
      generalAction: action as ShortcutAction, binding, rawBinding: rawBindings[action],
    })),
    ...SUBTITLE_NAVIGATION_ACTIONS.map(action => ({
      generalAction: undefined, binding: restored.subtitleNavigation.bindings[action], rawBinding: rawSubtitles[action],
    })),
  ]
  const { supportsSubtitlePreservingPip } = getBrowserCapabilities()
  const keySources = bindings.filter(({ generalAction, binding }) =>
    binding?.enabled && (!generalAction || isShortcutSupported(generalAction, supportsSubtitlePreservingPip)),
  ).map(({ generalAction, binding, rawBinding }) => {
    const legacy = isRecord(rawBinding) ? rawBinding : {}
    const hasLegacyPrimary = legacy.key !== undefined
    const hasLegacyAdditional = legacy.additionalKeys !== undefined
    return {
      generalAction,
      binding,
      legacyKeys: getBindingKeys({
        key: hasLegacyPrimary ? binding.key : null,
        additionalKeys: hasLegacyAdditional ? binding.additionalKeys : undefined,
      }),
      recoveredKeys: getBindingKeys({
        key: hasLegacyPrimary ? null : binding.key,
        additionalKeys: hasLegacyAdditional ? undefined : binding.additionalKeys,
      }),
    }
  })

  // An old client can claim a recovered key even when it knows the action that
  // previously owned it. Collect claims before disabling any bindings.
  const legacyClaims = keySources.flatMap(({ binding, legacyKeys }) => legacyKeys.map(key => ({ binding, key })))
  const { seekPairFor } = createShortcutCatalog(restored)
  for (const { generalAction, binding, recoveredKeys } of keySources) {
    const conflicts = recoveredKeys.some(key => legacyClaims.some(claim =>
      claim.binding !== binding && keyBindingsEqual(claim.key, key)))
    if (!conflicts) continue
    binding.enabled = false
    const pair = generalAction ? seekPairFor(generalAction) : undefined
    if (!pair) continue
    for (const action of Object.values(pair.actions)) {
      const direction = restored.bindings[action]
      if (direction) direction.enabled = false
    }
  }
  // Older clients can clear the primary field without seeing the other keys.
  // Promote after resolving conflicts so the promoted key remains a recovered key.
  for (const { binding } of bindings) {
    if (binding?.key !== null || !binding.additionalKeys?.length) continue
    const [key, ...additionalKeys] = binding.additionalKeys
    binding.key = key
    binding.additionalKeys = additionalKeys
  }
  return normalizeSettings(restored)
}
