import { MAX_SUBTITLE_CUES, normalizeNetflixTimedText, readWebVttCues, type SubtitleCue } from '@/shared/netflix-subtitles'

const vttEntities: Readonly<Record<string, string>> = {
  amp: '&', lt: '<', gt: '>', nbsp: '\u00a0', lrm: '\u200e', rlm: '\u200f',
}
const plainCueText = (text: string): string => text
  .replace(/<rt(?:[ .][^>\n]*)?>[^]*?<\/rt>/gi, '')
  .replace(/<\/?(?:[biucv]|lang|ruby|rt)(?:[ .][^>\n]*)?>|<\d[\d:.]*>/gi, '')
  .replace(/&(amp|lt|gt|nbsp|lrm|rlm);/g, (_, entity: string) => vttEntities[entity])

export function secondarySubtitleCues(document: string) {
  const cues = readWebVttCues(normalizeNetflixTimedText(document), plainCueText)
    .sort((left, right) => left.startMs - right.startMs)
  if (!cues.length || cues.length > MAX_SUBTITLE_CUES) throw new Error('No usable secondary subtitle cues.')
  return cues
}

export function secondarySubtitleTextAt(cues: readonly SubtitleCue[], currentMs: number): string {
  const active: string[] = []
  for (const cue of cues) {
    if (cue.startMs > currentMs) break
    if (cue.endMs > currentMs) active.push(cue.text)
  }
  return [...new Set(active)].join('\n')
}
