import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'

const startTime = 10.1
const holdDelay = 250

type Gesture = {
  id: number | string
  timer: number
  wasPaused: boolean
  speed: number
  applied: boolean
}

function play(video: HTMLVideoElement, fail: () => void) {
  if (video.ended) video.currentTime = 0
  video.play().catch((error) => {
    // Releasing a hold can pause the video while its first frame is still loading.
    if (error.name !== 'AbortError') fail()
  })
}

export function Demo({ videoRef }: { videoRef: RefObject<HTMLVideoElement | null> }) {
  const gesture = useRef<Gesture | null>(null)
  const initialTime = useRef(startTime)
  const timer = useRef<number | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [holding, setHolding] = useState(false)
  const [time, setTime] = useState(Math.floor(startTime))
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)

  function notify(text: string) {
    window.clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 1100)
  }

  const toggle = useCallback(() => {
    const video = videoRef.current
    if (!video || gesture.current) return
    setMessage('')
    if (video.paused) play(video, () => setFailed(true))
    else video.pause()
  }, [videoRef])

  function rewind() {
    const video = videoRef.current!
    const ready = video.readyState >= HTMLMediaElement.HAVE_METADATA
    const from = ready ? video.currentTime : initialTime.current
    const to = Math.max(0, from - 10)
    if (ready) video.currentTime = to
    else {
      initialTime.current = to
      // load() aborts a pending play. Reuse the current request until loadedmetadata.
      if (video.paused && video.networkState !== HTMLMediaElement.NETWORK_LOADING) video.load()
    }
    notify(`Rewound ${Math.round(from - to)}s`)
  }

  const end = useCallback(
    (id: Gesture['id'], cancelled = false) => {
      const current = gesture.current
      if (!current || current.id !== id) return
      gesture.current = null
      window.clearTimeout(current.timer)
      const video = videoRef.current
      if (current.applied && video) {
        video.playbackRate = current.speed
        if (current.wasPaused) video.pause()
        setHolding(false)
      } else if (!cancelled) {
        if (id === 'KeyK') toggle()
        else notify('Hold the button for 2×')
      }
    },
    [videoRef, toggle],
  )

  function begin(id: Gesture['id']) {
    if (gesture.current) return
    const video = videoRef.current!
    setMessage('')
    const timer = window.setTimeout(() => {
      const current = gesture.current
      if (!current || current.id !== id) return
      current.applied = true
      setHolding(true)
      video.playbackRate = 2
      play(video, () => {
        end(id, true)
        setFailed(true)
      })
    }, holdDelay)
    gesture.current = { id, timer, wasPaused: video.paused, speed: video.playbackRate, applied: false }
  }

  function keyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const holdButton = (event.target as HTMLElement).closest('[data-hold]')
    if (event.code === 'KeyK' || (holdButton && ['Enter', 'Space'].includes(event.code))) {
      event.preventDefault()
      if (!event.repeat) begin(event.code)
    } else if (event.code === 'ArrowLeft') {
      event.preventDefault()
      if (!event.repeat) rewind()
    }
  }

  const cancel = useCallback(() => {
    if (gesture.current) end(gesture.current.id, true)
  }, [end])

  useEffect(() => {
    function keyUp(event: globalThis.KeyboardEvent) {
      if (event.code !== gesture.current?.id) return
      event.preventDefault()
      end(event.code)
    }
    function hide() {
      if (!document.hidden) return
      cancel()
      videoRef.current?.pause()
    }
    window.addEventListener('keyup', keyUp)
    window.addEventListener('blur', cancel)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('keyup', keyUp)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', hide)
      cancel()
      window.clearTimeout(timer.current)
    }
  }, [end, cancel, videoRef])

  let status = playing ? 'Playing' : 'Paused'
  if (playing && holding) status = 'Playing at 2×'
  if (message) status = message
  if (failed) status = 'Playback unavailable'

  return (
    <section id="demo" className="demo wrap">
      <div className="deck">
        <header>
          <h2>Try the keys</h2>
          <p id="demo-help">Click the video to try these shortcuts, or use the buttons.</p>
        </header>
        <div
          className="player"
          role="group"
          aria-label="Interactive shortcut demo"
          aria-describedby="demo-help"
          onKeyDown={keyDown}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) cancel()
          }}
        >
          <div className="screen">
            <button
              type="button"
              className="viewport"
              onClick={toggle}
              aria-label={playing ? 'Pause sample' : 'Play sample'}
            >
              <video
                ref={videoRef}
                muted
                playsInline
                preload="none"
                poster="/assets/sintel-poster.webp"
                src="/assets/sintel-demo.mp4"
                onLoadedMetadata={(event) => {
                  event.currentTarget.currentTime = initialTime.current
                }}
                onPlay={() => {
                  setPlaying(true)
                  setFailed(false)
                }}
                onPause={() => setPlaying(false)}
                onTimeUpdate={(event) => setTime(Math.floor(event.currentTarget.currentTime))}
                onError={() => setFailed(true)}
              />
              {!playing && (
                <span>
                  <Play fill="currentColor" aria-hidden="true" />
                </span>
              )}
            </button>
            <div className="screen-bar">
              <strong>Sintel</strong>
              <span role="status">{status}</span>
              <time>0:{String(time).padStart(2, '0')}</time>
            </div>
          </div>
          <div className="key-controls">
            <Button variant="secondary" onClick={toggle}>
              <Kbd>K</Kbd>
              <span>
                Play / pause<small>Tap once to toggle playback.</small>
              </span>
            </Button>
            <Button
              variant="secondary"
              data-hold=""
              aria-pressed={holding}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                begin(event.pointerId)
              }}
              onPointerUp={(event) => end(event.pointerId)}
              onPointerCancel={(event) => end(event.pointerId, true)}
              onLostPointerCapture={(event) => end(event.pointerId, true)}
              onContextMenu={(event) => event.preventDefault()}
            >
              <Kbd>K</Kbd>
              <span>
                Hold for 2×<small>Release to return to your speed.</small>
              </span>
            </Button>
            <Button variant="secondary" onClick={rewind}>
              <Kbd>←</Kbd>
              <span>
                Rewind 10 seconds<small>Jump back to catch a line.</small>
              </span>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
