import { afterEach, describe, expect, it, vi } from 'vitest'
import { applySubtitleBackground } from './subtitle-background'
import { PLAYER_BACKGROUND_SHAPE, subtitleBackgroundPath } from './subtitle-background-shape'

const shape = `[${PLAYER_BACKGROUND_SHAPE}]`
const row = (left: number, top: number, width: number) => ({ left, top, width, height: 20 })

describe('rounded subtitle backgrounds', () => {
  afterEach(() => {
    applySubtitleBackground(document, 'none')
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  it('rounds inner and outer turns when a wider line follows a shorter line', () => {
    const path = subtitleBackgroundPath([row(0, 16, 100), row(20, 0, 60)])
    expect(path.match(/M /g)).toHaveLength(1)
    expect(path).toContain('V 13 Q 80 16 83 16 H 97 Q 100 16 100 19')
    expect(path).toContain('V 19 Q 0 16 3 16 H 17 Q 20 16 20 13')
  })

  it('joins aligned edges, limits small turns and keeps distant cues apart', () => {
    const path = subtitleBackgroundPath([row(0, 0, 100), row(0, 22, 98), row(200, 39, 100)])
    expect(path.match(/M /g)).toHaveLength(2)
    expect(path).toContain('V 20 Q 100 21 99 21 H 99 Q 98 21 98 22')
    expect(path).toContain('Q 0 42 0 39 V 3 Q 0 0 3 0')
  })

  it.each(['class="player-timedtext"', 'data-uia="subtitle-text"', 'class="player-timedtext-text-container"'])(
    'measures bare text in %s and leaves native styling intact until the text has a box', async attribute => {
      document.body.innerHTML = `<style>.native { background-color: red; }</style><div ${attribute}>Caption</div>`
      const layer = document.querySelector('div')!
      layer.classList.add('native')
      const range = document.createRange()
      const rects = vi.fn(() => [] as DOMRect[])
      Object.assign(range, { getClientRects: rects })
      vi.spyOn(document, 'createRange').mockReturnValue(range)
      applySubtitleBackground(document, 55)
      expect(getComputedStyle(layer).backgroundColor).toBe('rgb(255, 0, 0)')
      rects.mockReturnValue([new DOMRect(20, 40, 60, 20)])
      window.dispatchEvent(new Event('resize'))
      await vi.waitFor(() => expect(layer.querySelector(`${shape} path`)).toHaveAttribute('d', expect.stringContaining('M 19.4 40')))
      expect(range.toString()).toBe('Caption')
      expect(getComputedStyle(layer).backgroundColor).toBe('rgba(0, 0, 0, 0)')
      applySubtitleBackground(document, 0)
      expect(getComputedStyle(layer).backgroundColor).toBe('rgb(255, 0, 0)')
      expect(layer.innerHTML).toBe('Caption')
    },
  )

  it('skips transparent cue ancestors while continuing to paint visible siblings', async () => {
    document.body.innerHTML = `<div class="player-timedtext">
      <div style="opacity:0"><div class="player-timedtext-text-container"><span>Hidden</span></div></div>
      <div class="player-timedtext-text-container"><span>Visible</span></div>
    </div>`
    const [hidden, visible] = document.querySelectorAll('span')
    vi.spyOn(hidden, 'getClientRects').mockReturnValue([new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList)
    vi.spyOn(visible, 'getClientRects').mockReturnValue([new DOMRect(0, 80, 100, 20)] as unknown as DOMRectList)
    applySubtitleBackground(document, 80)
    const path = document.querySelector(`${shape} path`)!
    expect(path.getAttribute('d')?.match(/M /g)).toHaveLength(1)
    expect(path.getAttribute('d')).toContain('M -0.6 80')
    hidden.parentElement!.parentElement!.style.opacity = '1'
    await vi.waitFor(() => expect(path.getAttribute('d')?.match(/M /g)).toHaveLength(2))
  })

  it('paints wrapped and overlapping fragments once, follows cue replacement and removes the layer at zero', async () => {
    document.body.innerHTML = '<div class="player-timedtext"><div class="player-timedtext-text-container"><span>First</span><span>Next</span></div></div>'
    const layer = document.body.firstElementChild!
    const [first, second] = layer.querySelectorAll('span')
    vi.spyOn(first, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 100, 20), new DOMRect(20, 15, 60, 20),
    ] as unknown as DOMRectList)
    vi.spyOn(second, 'getClientRects').mockReturnValue([new DOMRect(50, 15, 50, 20)] as unknown as DOMRectList)
    applySubtitleBackground(document, 55)
    const path = layer.querySelector(`${shape} path`)!
    expect(layer.querySelectorAll('path')).toHaveLength(1)
    expect(path).toHaveAttribute('fill-rule', 'nonzero')
    expect(getComputedStyle(path).fill).toBe('rgba(0, 0, 0, 0.55)')
    expect(getComputedStyle(first).backgroundColor).toBe('rgba(0, 0, 0, 0)')
    expect(path.getAttribute('d')?.match(/M /g)).toHaveLength(2)
    const replacement = layer.cloneNode(true) as HTMLElement
    layer.replaceWith(replacement)
    await vi.waitFor(() => expect(path.parentElement?.parentElement).toBeNull())
    expect(replacement.querySelectorAll(shape)).toHaveLength(1)
    applySubtitleBackground(document, 0)
    expect(document.querySelector(shape)).toBeNull()
    expect(replacement.textContent).toBe('FirstNext')
  })
})
