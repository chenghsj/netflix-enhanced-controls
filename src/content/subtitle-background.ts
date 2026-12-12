import { subtitleBackgroundColor, subtitleBackgroundPercent } from '@/shared/subtitle-background'
import type { SubtitleBackground } from '@/shared/shortcut-types'
import { PLAYER_BACKGROUND_SHAPE, subtitleBackgroundPath, type SubtitleBackgroundRect } from './subtitle-background-shape'

const STYLE_ID = 'shortcut-override-subtitle-background'
const BACKGROUND_ATTRIBUTE = 'data-shortcut-override-subtitle-background'
const LAYERS = '.player-timedtext, [data-uia="subtitle-text"], .player-timedtext-text-container'
const SVG_NS = 'http://www.w3.org/2000/svg'

function createShape(layer: HTMLElement) {
  // A replacement layer may be a deep clone of the previous caption tree.
  layer.querySelectorAll(`:scope > [${PLAYER_BACKGROUND_SHAPE}]`).forEach(node => node.remove())
  const svg = layer.ownerDocument.createElementNS(SVG_NS, 'svg')
  svg.setAttribute(PLAYER_BACKGROUND_SHAPE, '')
  svg.setAttribute('aria-hidden', 'true')
  // A one-unit viewport gives us both the offset and scale of the positioned
  // ancestor, even when the player uses CSS transforms or zoom.
  Object.assign(svg.style, {
    position: 'absolute', left: '0', top: '0', width: '1px', height: '1px',
    overflow: 'visible', pointerEvents: 'none', zIndex: '-1',
  })
  const path = layer.ownerDocument.createElementNS(SVG_NS, 'path')
  path.setAttribute('fill-rule', 'nonzero')
  svg.append(path)
  layer.append(svg)
  return { svg, path }
}

type Cue = HTMLElement | Text

function collectCues(layer: HTMLElement) {
  const cues = new Set<Cue>()
  const walker = layer.ownerDocument.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    const parent = node.parentElement!
    cues.add(parent.tagName === 'SPAN' && !parent.matches(LAYERS) ? parent : node as Text)
  }
  return cues
}

function cueRects(cue: Cue, layer: HTMLElement) {
  const element = cue instanceof Text ? cue.parentElement : cue
  // Opacity is not inherited. The shared SVG sits outside hidden cue branches.
  for (let node = element; node; node = node.parentElement) {
    const style = node.ownerDocument.defaultView?.getComputedStyle(node)
    if (node.hidden || style?.display === 'none' || style?.opacity === '0' ||
      style?.visibility === 'hidden' || style?.visibility === 'collapse') return []
    if (node === layer) break
  }
  if (!(cue instanceof Text)) return cue.getClientRects()
  // A bare caption's containing block can span the entire player.
  const range = cue.ownerDocument.createRange()
  range.selectNodeContents(cue)
  return range.getClientRects?.() ?? []
}

function measure(layer: HTMLElement, cues: Set<Cue>, svg: SVGSVGElement) {
  const origin = svg.getBoundingClientRect()
  const sx = origin.width || 1
  const sy = origin.height || 1
  const rects: SubtitleBackgroundRect[] = []
  for (const cue of cues) {
    for (const rect of cueRects(cue, layer)) {
      if (!rect.width || !rect.height) continue
      const pad = rect.height * 0.18
      rects.push({
        left: (rect.left - origin.left - pad) / sx,
        top: (rect.top - origin.top) / sy,
        width: (rect.width + 2 * pad) / sx,
        height: rect.height / sy,
      })
    }
  }
  return subtitleBackgroundPath(rects, sy)
}

function watchSubtitles(doc: Document) {
  const win = doc.defaultView!
  const shapes = new Map<HTMLElement, ReturnType<typeof createShape>>()
  let frame = 0
  const schedule = () => {
    if (!frame) frame = win.requestAnimationFrame(render)
  }
  const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null

  function render() {
    frame = 0
    const layers = new Map<HTMLElement, Set<Cue>>()
    for (const layer of doc.querySelectorAll<HTMLElement>(LAYERS)) {
      if (layer.parentElement?.closest(LAYERS)) continue
      const cues = collectCues(layer)
      if (cues.size) layers.set(layer, cues)
    }
    for (const [layer, shape] of shapes) {
      if (layers.has(layer) && shape.svg.parentElement === layer) continue
      resize?.unobserve(layer)
      shape.svg.remove()
      shapes.delete(layer)
    }
    for (const [layer, cues] of layers) {
      let shape = shapes.get(layer)
      if (!shape) {
        shape = createShape(layer)
        shapes.set(layer, shape)
        resize?.observe(layer)
      }
      const d = measure(layer, cues, shape.svg)
      if (shape.path.getAttribute('d') !== d) shape.path.setAttribute('d', d)
    }
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target instanceof Element ? record.target : record.target.parentElement
      if (target?.closest(LAYERS) || (target instanceof HTMLElement && shapes.has(target)) ||
        [...record.addedNodes, ...record.removedNodes].some(node =>
          node instanceof Element && (node.matches(LAYERS) || node.querySelector(LAYERS)))) {
        schedule()
        return
      }
    }
  })
  render()
  observer.observe(doc.documentElement, {
    subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ['style', 'class', 'hidden', 'data-uia'],
  })
  win.addEventListener('resize', schedule)
  return {
    schedule,
    destroy() {
      win.removeEventListener('resize', schedule)
      observer.disconnect()
      resize?.disconnect()
      if (frame) win.cancelAnimationFrame(frame)
      for (const { svg } of shapes.values()) svg.remove()
    },
  }
}

const watchers = new WeakMap<Document, ReturnType<typeof watchSubtitles>>()

export const applySubtitleBackground = (doc: Document, background: SubtitleBackground): void => {
  const root = doc.documentElement
  let style = doc.getElementById(STYLE_ID)
  const watcher = watchers.get(doc)
  if (subtitleBackgroundPercent(background) === 0) {
    watcher?.destroy()
    watchers.delete(doc)
    root.removeAttribute(BACKGROUND_ATTRIBUTE)
    style?.remove()
    return
  }
  if (!style) {
    style = doc.createElement('style')
    style.id = STYLE_ID
    root.append(style)
  }
  if (root.getAttribute(BACKGROUND_ATTRIBUTE) !== String(background) || !style.textContent) {
    // Keep player styles out of the separate PiP document.
    const scope = `html[${BACKGROUND_ATTRIBUTE}]`
    const painted = `${scope} :is(${LAYERS}):has(> [${PLAYER_BACKGROUND_SHAPE}] > path[d]:not([d=""]))`
    style.textContent = `
      ${painted} { isolation: isolate !important; }
      ${painted}, ${painted} :is(${LAYERS}, span) { background-color: transparent !important; }
      ${scope} [${PLAYER_BACKGROUND_SHAPE}] > path { fill: ${subtitleBackgroundColor(background)} !important; }`
    root.setAttribute(BACKGROUND_ATTRIBUTE, String(background))
  }
  if (watcher) watcher.schedule()
  else watchers.set(doc, watchSubtitles(doc))
}
