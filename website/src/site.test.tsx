import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { render as prerender } from './render'
import { guidePath, origin, pageFor, pages, stores } from './site'
import { Stage } from './stage'

function staticPage(path: string) {
  const { head, app } = prerender(path)
  return new DOMParser().parseFromString(`<head>${head}</head><body>${app}</body>`, 'text/html')
}

describe('static site', () => {
  test('links to every guide from the static homepage and keeps search previews distinct', () => {
    const home = staticPage('/')
    const all = Object.values(pages)
    for (const field of ['path', 'title', 'description'] as const) {
      expect(new Set(all.map((page) => page[field])).size).toBe(all.length)
    }
    for (const { path } of all) {
      expect(home.querySelector(`a[href="${path}"]`)).not.toBeNull()
    }
  })

  test.each(Object.values(pages))('renders consistent search metadata for $path', (page) => {
    const url = origin + page.path
    const doc = staticPage(page.path)
    expect(doc.title).toBe(page.title)
    expect(doc.querySelectorAll('main h1')).toHaveLength(1)
    expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(page.description)
    expect(doc.querySelector('meta[name="robots"]')?.getAttribute('content')).not.toContain('noindex')
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(url)
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(url)
    expect(prerender(page.path + 'index.html').head).toBe(prerender(page.path).head)
    const json = doc.querySelector('script[type="application/ld+json"]')!.textContent!
    const graph = JSON.parse(json)['@graph']
    expect(graph).toContainEqual(expect.objectContaining({ '@type': 'WebPage', url, name: doc.title }))
    if (page.path !== '/') {
      expect(pageFor(page.path.slice(0, -1))).toBe(pageFor(page.path))
      expect(doc.querySelector('h1')?.textContent).toBe(page.heading)
      expect(graph).toContainEqual(expect.objectContaining({
        '@type': 'BreadcrumbList',
        itemListElement: [
          expect.objectContaining({ position: 1, item: origin + '/' }),
          expect.objectContaining({ position: 2, item: url, name: page.label }),
        ],
      }))
    }
  })

  test('prerenders store links without inline styles', () => {
    const { head, app } = prerender('/')
    expect(head).toContain('SoftwareApplication')
    for (const store of Object.values(stores)) expect(app).toContain(store)
    expect(app).not.toContain(' style="')
  })

  test('keeps the guide deep links and the static 404 distinct', () => {
    expect(pageFor(guidePath + 'index.html')).toBe('guide')
    expect(pageFor('/keyboard-shortcuts')).toBe('guide')
    const { app, head } = prerender(guidePath)
    expect(head).toContain('BreadcrumbList')
    for (const section of ['remap', 'rewind', 'subtitles']) {
      expect(app).toContain(`id="${section}"`)
    }
    const missing = prerender('/unknown').head
    expect(missing).toContain('noindex')
    expect(missing).not.toContain('canonical')
  })
})

describe('interactive clip', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function setup() {
    vi.useFakeTimers()
    const { container, getByRole } = render(<Stage />)
    const video = container.querySelector('video')!
    const play = vi.spyOn(video, 'play').mockResolvedValue(undefined)
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => {})
    const viewport = getByRole('button', { name: 'Play sample' })
    return { video, viewport, play, pause, status: getByRole('status'), container, getByRole }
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

  test('the visitor can move rewind to another key', () => {
    const { video, container, getByRole } = setup()
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(HTMLMediaElement.HAVE_METADATA)
    const hint = container.querySelector('.hint')!
    video.currentTime = 12
    fireEvent.click(getByRole('button', { name: 'Change this key' }))
    expect(hint.textContent).toBe('Press the key you want.')
    fireEvent.keyDown(document.body, { code: 'KeyK', key: 'k' })
    expect(hint.textContent).toContain('K already')
    fireEvent.keyDown(document.body, { code: 'KeyQ', key: 'q' })
    expect(hint.textContent).toBe('Now Q rewinds.')
    expect(video.currentTime).toBe(12)
    fireEvent.keyDown(document.body, { code: 'ArrowLeft', key: 'ArrowLeft' })
    expect(video.currentTime).toBe(12)
    fireEvent.keyDown(document.body, { code: 'KeyQ', key: 'q' })
    expect(video.currentTime).toBe(2)
  })

  test('Escape keeps the current key and browser shortcuts pass through', () => {
    const { video, getByRole } = setup()
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(HTMLMediaElement.HAVE_METADATA)
    video.currentTime = 12
    fireEvent.keyDown(document.body, { code: 'ArrowLeft', key: 'ArrowLeft', altKey: true })
    expect(video.currentTime).toBe(12)
    fireEvent.click(getByRole('button', { name: 'Change this key' }))
    fireEvent.keyDown(document.body, { code: 'Escape', key: 'Escape' })
    fireEvent.keyDown(document.body, { code: 'ArrowLeft', key: 'ArrowLeft' })
    expect(video.currentTime).toBe(2)
  })

  test('touch devices are told to tap and see no key names', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
    const { container, getByRole } = setup()
    expect(container.querySelector('.hint')!.textContent).toBe('Tap the key to go back 10 seconds.')
    expect(getByRole('button', { name: 'Hold for 2×' })).toBeTruthy()
    expect(container.querySelector('[data-slot="kbd"]')).toBeNull()
    vi.unstubAllGlobals()
  })

  test('rewinding after the end plays the clip again', () => {
    const { video, play } = setup()
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(HTMLMediaElement.HAVE_METADATA)
    const ended = vi.spyOn(video, 'ended', 'get').mockReturnValue(true)
    video.currentTime = 12
    play.mockImplementation(async () => ended.mockReturnValue(false) && undefined)
    fireEvent.keyDown(document.body, { code: 'ArrowLeft', key: 'ArrowLeft' })
    expect(play).toHaveBeenCalledOnce()
  })
})
