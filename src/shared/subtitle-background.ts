import { SUBTITLE_BACKGROUNDS, type SubtitleBackground, type SubtitleBackgroundPreset } from './shortcut-types'

export const SUBTITLE_BACKGROUND_LIMITS = { min: 0, max: 100, count: 6 } as const
export const SUBTITLE_BACKGROUND_CORNER_RATIO = 0.15
const PRESET_PERCENT = { none: 0, translucent: 55, dark: 80 } as const

export const subtitleBackgroundPercent = (background: SubtitleBackground): number =>
  typeof background === 'number' ? background : PRESET_PERCENT[background]

export const DEFAULT_SUBTITLE_BACKGROUND_CYCLE = SUBTITLE_BACKGROUNDS.map(subtitleBackgroundPercent)

export const subtitleBackgroundFromPercent = (percent: number): SubtitleBackground =>
  SUBTITLE_BACKGROUNDS.find(preset => PRESET_PERCENT[preset] === percent) ?? percent

export const subtitleBackgroundColor = (background: SubtitleBackground): string =>
  `rgba(0, 0, 0, ${subtitleBackgroundPercent(background) / 100})`

export const isSubtitleBackgroundPercent = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) &&
  value >= SUBTITLE_BACKGROUND_LIMITS.min && value <= SUBTITLE_BACKGROUND_LIMITS.max

const isPreset = (value: unknown): value is SubtitleBackgroundPreset =>
  SUBTITLE_BACKGROUNDS.some(background => background === value)

export const isSubtitleBackground = (value: unknown): value is SubtitleBackground =>
  isPreset(value) || isSubtitleBackgroundPercent(value)

export const isSubtitleBackgroundCycle = (value: unknown): value is number[] =>
  Array.isArray(value) && value.length >= 2 && value.length <= SUBTITLE_BACKGROUND_LIMITS.count &&
  value.every(isSubtitleBackgroundPercent) && new Set(value).size === value.length

// Keep the order of cycles saved by the preset-only editor.
export const migrateSubtitleBackgroundCycle = (value: unknown): unknown =>
  Array.isArray(value) && value.every(isPreset) ? value.map(subtitleBackgroundPercent) : value

export const nextSubtitleBackground = (cycle: readonly number[], current: SubtitleBackground): SubtitleBackground => {
  const index = cycle.indexOf(subtitleBackgroundPercent(current))
  return subtitleBackgroundFromPercent(cycle[(index + 1) % cycle.length])
}
