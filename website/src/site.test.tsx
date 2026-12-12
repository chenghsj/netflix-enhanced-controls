import { createRef } from 'react'
import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { Demo } from './demo'
import { render as prerender } from './render'
import { guidePath, pageFor, stores } from './site'

describe('static site', () => {
  test('prerenders store and film links without loading the product film or inline styles', () => {
    const { head, app } = prerender('/')
    expect(head).toContain('SoftwareApplication')
    for (const store of Object.values(stores)) expect(app).toContain(store)
    expect(app).toContain('href="https://www.youtube.com/watch?v=tpnYxf8SP7E"')
    expect(app).not.toContain('overview.mp4')
    expect(app).not.toContain(' style="')
  })

  test('does not preload the desktop mascot on every screen', () => {
    const { head, app } = prerender('/')
    expect(head + app).not.toContain('href="/assets/television-small.webp"')
  })

  test('keeps the guide deep links and the static 404 distinct', () => {
    expect(pageFor(guidePath + 'index.html')).toBe('guide')
    expect(pageFor('/keyboard-shortcuts')).toBe('guide')
    const { app, head } = prerender(guidePath)
    expect(head).toContain('BreadcrumbList')
    for (const section of ['remap', 'rewind', 'subtitles']) {
      expect(app).toContain(`id="${section}"`)
    }
    expect(prerender('/unknown').head).toContain('noindex')
  })
})

describe('interactive clip', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function setup() {
    vi.useFakeTimers()
    const ref = createRef<HTMLVideoElement>()
    const { getByRole } = render(<Demo videoRef={ref} />)
    const video = ref.current!
    const play = vi.spyOn(video, 'play').mockResolvedValue(undefined)
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => {})
    const viewport = getByRole('button', { name: 'Play sample' })
    return { video, viewport, play, pause, status: getByRole('status') }
  }

  test('tapping K toggles once and cancels the hold timer', () => {
    const { viewport, play, video } = setup()
    fireEvent.keyDown(viewport, { code: 'KeyK' })
    fireEvent.keyUp(window, { code: 'KeyK' })
    act(() => vi.advanceTimersByTime(300))
    expect(play).toHaveBeenCalledTimes(1)
    expect(video.playbackRate).toBe(1)
  })

  test('rewinding during the initial play queues a seek without aborting playback', () => {
    const { viewport, video, play } = setup()
    const load = vi.spyOn(video, 'load').mockImplementation(() => {})
    fireEvent.keyDown(viewport, { code: 'KeyK' })
    fireEvent.keyUp(window, { code: 'KeyK' })
    vi.spyOn(video, 'paused', 'get').mockReturnValue(false)
    fireEvent.keyDown(viewport, { code: 'ArrowLeft' })
    expect(load).not.toHaveBeenCalled()
    fireEvent.loadedMetadata(video)
    expect(video.currentTime).toBeCloseTo(0.1)
    expect(play).toHaveBeenCalledOnce()
  })

  test('rewind before playing starts a single load and applies the latest position', () => {
    const { viewport, video, play } = setup()
    const load = vi.spyOn(video, 'load').mockImplementation(() => {})
    fireEvent.keyDown(viewport, { code: 'ArrowLeft' })
    vi.spyOn(video, 'networkState', 'get').mockReturnValue(HTMLMediaElement.NETWORK_LOADING)
    fireEvent.keyDown(viewport, { code: 'ArrowLeft' })
    expect(load).toHaveBeenCalledOnce()
    fireEvent.loadedMetadata(video)
    expect(video.currentTime).toBe(0)
    expect(play).not.toHaveBeenCalled()
  })

  test('stops announcing double speed at the end of the clip even while K is held', () => {
    const { viewport, video, status } = setup()
    fireEvent.keyDown(viewport, { code: 'KeyK' })
    act(() => vi.advanceTimersByTime(250))
    fireEvent.play(video)
    expect(status.textContent).toBe('Playing at 2×')
    fireEvent.pause(video)
    fireEvent.ended(video)
    expect(status.textContent).toBe('Paused')
    fireEvent.keyUp(window, { code: 'KeyK' })
    expect(video.playbackRate).toBe(1)
  })

  test('holding K restores the original rate and pause state when focus is lost', () => {
    const { viewport, video, play, pause } = setup()
    video.playbackRate = 1.25
    fireEvent.keyDown(viewport, { code: 'KeyK' })
    act(() => vi.advanceTimersByTime(250))
    expect(play).toHaveBeenCalledOnce()
    expect(video.playbackRate).toBe(2)
    fireEvent.blur(window)
    expect(video.playbackRate).toBe(1.25)
    expect(pause).toHaveBeenCalledOnce()
  })
})
