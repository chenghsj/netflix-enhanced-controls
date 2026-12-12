import { SUBTITLE_BACKGROUND_CORNER_RATIO } from '@/shared/subtitle-background'

export const PLAYER_BACKGROUND_SHAPE = 'data-shortcut-override-subtitle-shape'

export type SubtitleBackgroundRect = {
  left: number
  top: number
  width: number
  height: number
}

type Point = { x: number; y: number }
const format = (value: number) => Number(value.toFixed(3))
const distance = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
const toward = (a: Point, b: Point, amount: number): Point => ({
  x: a.x + Math.sign(b.x - a.x) * amount,
  y: a.y + Math.sign(b.y - a.y) * amount,
})

// Trace one edge from top to bottom. Keep the wider row through the overlap,
// or share a small line gap equally. Aligned edges need no extra corners.
function edge(rows: SubtitleBackgroundRect[], right: boolean): Point[] {
  const x = (row: SubtitleBackgroundRect) => right ? row.left + row.width : row.left
  const points = [{ x: x(rows[0]), y: rows[0].top }]
  for (let i = 1; i < rows.length; i++) {
    const upper = rows[i - 1]
    const lower = rows[i]
    const from = x(upper)
    const to = x(lower)
    if (from === to) continue
    const bottom = upper.top + upper.height
    const extendsOutward = right ? to > from : to < from
    const y = bottom < lower.top ? (bottom + lower.top) / 2 : extendsOutward ? lower.top : bottom
    points.push({ x: from, y }, { x: to, y })
  }
  const last = rows[rows.length - 1]
  points.push({ x: x(last), y: last.top + last.height })
  return points
}

function connectedPath(rows: SubtitleBackgroundRect[]): string {
  const radius = Math.min(...rows.map(row => row.height)) * SUBTITLE_BACKGROUND_CORNER_RATIO
  const outline = [...edge(rows, true), ...edge(rows, false).reverse()]
  const corners = outline.map((point, index) => {
    const previous = outline.at(index - 1)!
    const next = outline[(index + 1) % outline.length]
    // Short steps between similar line widths must never fold over themselves.
    const r = Math.min(radius, distance(point, previous) / 2, distance(point, next) / 2)
    return { point, start: toward(point, previous, r), end: toward(point, next, r) }
  })
  const last = corners[corners.length - 1].end
  const path = [`M ${format(last.x)} ${format(last.y)}`]
  for (const { point, start, end } of corners) {
    path.push(start.x === point.x ? `V ${format(start.y)}` : `H ${format(start.x)}`)
    path.push(`Q ${format(point.x)} ${format(point.y)} ${format(end.x)} ${format(end.y)}`)
  }
  return path.join(' ') + ' Z'
}

// All outlines have the same winding. A single nonzero fill paints the union
// once even if separate captions or style fragments overlap.
export function subtitleBackgroundPath(rects: SubtitleBackgroundRect[], scale = 1): string {
  const groups: SubtitleBackgroundRect[][] = []
  for (const rect of rects.sort((a, b) => a.top - b.top || a.left - b.left)) {
    const group = groups.at(-1)
    const prev = group?.at(-1)
    if (group && prev && prev.left < rect.left + rect.width && rect.left < prev.left + prev.width) {
      const gap = rect.top - (prev.top + prev.height)
      if (rect.top - prev.top > 2 / scale && Math.abs(gap) <= Math.min(prev.height, rect.height) * 0.4) {
        group.push(rect)
        continue
      }
    }
    groups.push([rect])
  }
  return groups.map(connectedPath).join(' ')
}
