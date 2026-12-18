import { MAX_SUBTITLE_CUES, readNetflixSubtitleCues, type SubtitleCue, type SubtitleTiming } from '@/shared/netflix-subtitles'

const vttEntities: Readonly<Record<string, string>> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', lrm: '\u200e', rlm: '\u200f',
}
const decodeVttEntity = (match: string, name: string) => {
  if (name[0] !== '#') return vttEntities[name] ?? match
  const code = name[1] === 'x' || name[1] === 'X' ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
  // Reject NUL, surrogates and out-of-range code points instead of throwing.
  return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : match
}
const plainCueText = (text: string): string => text
  .replace(/<rt(?:[ .][^>\n]*)?>[^]*?<\/rt>/gi, '')
  .replace(/<\/?(?:[biucv]|lang|ruby|rt)(?:[ .][^>\n]*)?>|<\d[\d:.]*>/gi, '')
  .replace(/&(#\d{1,7}|#[xX][\da-fA-F]{1,6}|[a-z]+);/g, decodeVttEntity)

export function secondarySubtitleCues(document: string) {
  const cues = readNetflixSubtitleCues(document, plainCueText)
    .sort((left, right) => left.startMs - right.startMs)
  if (!cues.length || cues.length > MAX_SUBTITLE_CUES) throw new Error('No usable secondary subtitle cues.')
  return cues
}

const MAX_ALIGNMENT_MS = 350

function captionEdges(cues: readonly SubtitleTiming[]) {
  const edges = new Map<number, { starts: boolean; ends: boolean; maxShift: number }>()
  for (const { startMs, endMs } of cues) {
    for (const time of [startMs, endMs]) {
      const edge = edges.get(time) ?? { starts: false, ends: false, maxShift: MAX_ALIGNMENT_MS }
      if (time === startMs) edge.starts = true
      else edge.ends = true
      // A short cue must still overlap the original interval after alignment.
      edge.maxShift = Math.min(edge.maxShift, endMs - startMs - 1)
      edges.set(time, edge)
    }
  }
  return edges
}

export function alignSecondarySubtitleCues(cues: readonly SubtitleCue[], primary: readonly SubtitleTiming[]): SubtitleCue[] {
  const source = captionEdges(cues)
  const target = captionEdges(primary)
  const times = [...new Set([...source.keys(), ...target.keys()])].sort((a, b) => a - b)
  const aligned = new Map<number, number>()
  // Nearby starts and ends can form a single quick cut. Move the entire group
  // only if both tracks have the same sequence, preserving gaps and overlaps.
  for (let first = 0; first < times.length;) {
    let end = first + 1
    while (end < times.length && times[end] - times[end - 1] <= MAX_ALIGNMENT_MS) end++
    const group = times.slice(first, end)
    const from = group.filter(time => source.has(time))
    const to = group.filter(time => target.has(time))
    if (from.length === to.length && from.every((time, index) => {
      const a = source.get(time)!
      const b = target.get(to[index])!
      return a.starts === b.starts && a.ends === b.ends && Math.abs(time - to[index]) <= Math.min(a.maxShift, b.maxShift)
    })) {
      from.forEach((time, index) => aligned.set(time, to[index]))
    }
    first = end
  }
  return cues.map(cue => ({ ...cue, startMs: aligned.get(cue.startMs) ?? cue.startMs, endMs: aligned.get(cue.endMs) ?? cue.endMs }))
}

type SecondaryCue = SubtitleCue & { primaryStart?: SubtitleCue; primaryEnd?: SubtitleCue }

// Netflix can wrap a single cue across several spans or lines.
const captionTextKey = (text: string) => text.normalize().replace(/[\s\u200b-\u200f\u202a-\u202e\u2066-\u2069]/gu, '')

export function pairSecondarySubtitleCues(cues: readonly SubtitleCue[], primary: readonly SubtitleCue[]) {
  const starts = new Map<number, SubtitleCue | undefined>()
  const ends = new Map<number, SubtitleCue | undefined>()
  const primaryTexts = new Set<string>()
  for (const line of primary) {
    const cue = { ...line, text: captionTextKey(line.text) }
    primaryTexts.add(cue.text)
    // A shared boundary alone cannot identify which simultaneous line to follow.
    starts.set(cue.startMs, starts.has(cue.startMs) ? undefined : cue)
    ends.set(cue.endMs, ends.has(cue.endMs) ? undefined : cue)
  }
  const paired = alignSecondarySubtitleCues(cues, primary).map(cue => ({
    ...cue, primaryStart: starts.get(cue.startMs), primaryEnd: ends.get(cue.endMs),
  }))
  return { cues: paired, primaryTexts }
}

export function secondarySubtitleAt(
  cues: readonly SecondaryCue[], currentMs: number,
  visiblePrimary?: () => readonly string[], primaryTexts?: ReadonlySet<string>,
) {
  const nearby: { cue: SecondaryCue; primary?: SubtitleCue }[] = []
  let nextChangeMs = Infinity
  for (const cue of cues) {
    if (cue.startMs > currentMs + MAX_ALIGNMENT_MS) {
      nextChangeMs = Math.min(nextChangeMs, cue.startMs)
      break
    }
    const { primaryStart, primaryEnd } = cue
    const until = cue.endMs + (primaryEnd ? MAX_ALIGNMENT_MS : 0)
    if (until <= currentMs) continue
    if (cue.startMs > currentMs) nextChangeMs = Math.min(nextChangeMs, cue.startMs)
    if (cue.endMs > currentMs) nextChangeMs = Math.min(nextChangeMs, cue.endMs)
    nextChangeMs = Math.min(nextChangeMs, until)
    if (!primaryStart && currentMs < cue.startMs) continue
    // For split translations only the matched outer edges follow the DOM.
    // Internal changes and gaps still use the secondary track's clock.
    let primary = primaryStart
    if (primaryStart !== primaryEnd) {
      const startLimit = cue.startMs + MAX_ALIGNMENT_MS
      const endLimit = cue.endMs - MAX_ALIGNMENT_MS
      if (primaryStart && currentMs < startLimit) nextChangeMs = Math.min(nextChangeMs, startLimit)
      else if (primaryEnd && currentMs >= endLimit) primary = primaryEnd
      else {
        if (primaryEnd) nextChangeMs = Math.min(nextChangeMs, endLimit)
        primary = undefined
      }
    }
    nearby.push({ cue, primary })
  }
  // A continuous cut may replace the same text node without a blank frame.
  // Prefer the line actually on screen over either side of the scheduled cut.
  const visible = visiblePrimary && nearby.some(line => line.primary) ? visiblePrimary().map(captionTextKey).filter(Boolean) : []
  const recognized = visible.filter(text => primaryTexts?.has(text))
  const unique = recognized.filter(text => nearby.filter(line => line.primary?.text === text).length === 1)
  const active = nearby.filter(({ cue, primary }) => {
    if (primary && visiblePrimary) {
      if (!visible.length) return false
      if (unique.includes(primary.text)) return true
      if (recognized.length && !recognized.includes(primary.text)) return false
    }
    // Fall back to the clock for repeated words or unrecognized formatting.
    return cue.startMs <= currentMs && currentMs < cue.endMs
  }).map(({ cue }) => cue.text)
  return { text: [...new Set(active)].join('\n'), nextChangeMs }
}
