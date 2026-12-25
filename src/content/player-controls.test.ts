import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { waitForSkipIntroButton } from './player-controls'

const appendSkipButton = () => {
  const button = document.createElement('button')
  button.dataset.uia = 'player-skip-intro'
  document.querySelector('[data-uia="player"]')!.append(button)
  return button
}

describe('waiting for an idle skip button', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/watch/123')
    document.body.innerHTML = '<div class="watch-video"><div data-uia="player"><video></video></div></div>'
    vi.useFakeTimers()
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => new DOMRect(0, 0, 100, 24))
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('reveals the controls and reports the mounted button once', async () => {
    let button: HTMLElement | undefined
    document.querySelector('[data-uia="player"]')!.addEventListener('pointermove', () => { button ??= appendSkipButton() })
    const onReady = vi.fn()
    waitForSkipIntroButton(document, () => true, onReady)
    await vi.advanceTimersByTimeAsync(2000)
    expect(onReady).toHaveBeenCalledExactlyOnceWith(button)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('waits for a mounted button to become visible', async () => {
    const button = appendSkipButton()
    button.style.opacity = '0'
    const onReady = vi.fn()
    waitForSkipIntroButton(document, () => true, onReady)
    await vi.advanceTimersByTimeAsync(300)
    expect(onReady).not.toHaveBeenCalled()
    button.style.opacity = '1'
    await vi.advanceTimersByTimeAsync(100)
    expect(onReady).toHaveBeenCalledOnce()
  })

  it.each(['superseded', 'watch changed', 'timed out'])('ignores a button that appears after the request is %s', async reason => {
    let current = true
    const onReady = vi.fn()
    waitForSkipIntroButton(document, () => current, onReady)
    if (reason === 'superseded') current = false
    if (reason === 'watch changed') window.history.replaceState(null, '', '/watch/456')
    if (reason === 'timed out') await vi.advanceTimersByTimeAsync(1500)
    appendSkipButton()
    await vi.advanceTimersByTimeAsync(2000)
    expect(onReady).not.toHaveBeenCalled()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('does nothing outside a watch page', () => {
    window.history.replaceState(null, '', '/browse')
    const onReady = vi.fn()
    appendSkipButton()
    waitForSkipIntroButton(document, () => true, onReady)
    expect(vi.getTimerCount()).toBe(0)
    expect(onReady).not.toHaveBeenCalled()
  })
})
