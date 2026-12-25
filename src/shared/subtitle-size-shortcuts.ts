import type { SubtitleSize, SubtitleSizeShortcut } from './shortcut-types'

export const SUBTITLE_SIZE_LIMITS = { min: 50, max: 300, count: 6 } as const
// Keep accepting cycles saved before the editor limit was reduced.
const MAX_STORED_SUBTITLE_SIZES = 12
export const DEFAULT_SUBTITLE_SIZE_CYCLE = [80, 100, 125]
const LEGACY_PERCENT = { small: 80, medium: 100, large: 125 } as const

export const subtitleSizePercent = (size: SubtitleSize): number =>
  typeof size === 'number' ? size : LEGACY_PERCENT[size]

export const subtitleSizeFromPercent = (size: number): SubtitleSize =>
  size === 80 ? 'small' : size === 100 ? 'medium' : size === 125 ? 'large' : size

export const isSubtitleSizePercent = (size: unknown): size is number =>
  typeof size === 'number' && Number.isInteger(size) && size >= SUBTITLE_SIZE_LIMITS.min && size <= SUBTITLE_SIZE_LIMITS.max

export const isSubtitleSize = (size: unknown): size is SubtitleSize =>
  isSubtitleSizePercent(size) || size === 'small' || size === 'medium' || size === 'large'

// Order is user-defined; validation must never reorder a cycle.
export const isSubtitleSizeList = (sizes: unknown, minCount = 2, maxCount = MAX_STORED_SUBTITLE_SIZES): sizes is number[] =>
  Array.isArray(sizes) && sizes.length >= minCount && sizes.length <= maxCount &&
  sizes.every(isSubtitleSizePercent) && new Set(sizes).size === sizes.length

export const getSubtitleSizeEditLimit = (savedCount: number): number =>
  Math.max(SUBTITLE_SIZE_LIMITS.count, savedCount)

export const isSubtitleSizeShortcut = (value: unknown): value is SubtitleSizeShortcut => {
  if (!value || typeof value !== 'object') return false
  const entry = value as Partial<SubtitleSizeShortcut>
  return typeof entry.id === 'string' && /^subtitle-size:[a-zA-Z0-9-]{1,64}$/.test(entry.id) &&
    (entry.kind === 'fixed' ? isSubtitleSizeList(entry.sizes, 1) && entry.sizes.length === 1
      : entry.kind === 'cycle' && isSubtitleSizeList(entry.sizes))
}

export const nextSubtitleSize = (sizes: readonly number[], current: SubtitleSize): SubtitleSize => {
  const index = sizes.indexOf(subtitleSizePercent(current))
  return subtitleSizeFromPercent(sizes[(index + 1) % sizes.length])
}

export const formatSubtitlePercentages = (values: readonly number[]): string => values.map(value => `${value}%`).join(' → ')
