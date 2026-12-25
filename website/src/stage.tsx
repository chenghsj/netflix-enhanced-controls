import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react'
import { Pause, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'

const startTime = 10.1
const holdDelay = 250

/** Lines of the clip, in seconds. The train arrives, passes and is gone at the end. */
const lines = [
  { from: 2.7, to: 4.9, text: 'Here it comes.' },
  { from: 10.5, to: 12.7, text: 'There it goes.' },
]

type Gesture = {
  id: number | string
  timer: number
  wasPaused: boolean
  speed: number
  applied: boolean
}
type RewindKey = { code: string; label: string }

const withModifier = (event: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey

/** Keys that would scroll the page or press a button are left alone. */
function readKey(event: globalThis.KeyboardEvent): RewindKey | null {
  if (event.code === 'ArrowLeft') return { code: event.code, label: '←' }
  if (event.code === 'ArrowRight') return { code: event.code, label: '→' }
  if (event.key.length !== 1 || event.key === ' ') return null
  return { code: event.code, label: event.key.toUpperCase() }
}

// Without a keyboard, the key on the page is the control and the text says so.
const touchQuery = '(pointer: coarse)'
const subscribeTouch = (update: () => void) => {
  const query = window.matchMedia?.(touchQuery)
  query?.addEventListener('change', update)
  return () => query?.removeEventListener('change', update)
}
const isTouch = () => window.matchMedia?.(touchQuery).matches ?? false

function play(video: HTMLVideoElement, fail: () => void) {
  if (video.ended) video.currentTime = 0
  video.play().catch((error) => {
    // Releasing a hold can pause the video while its first frame is still loading.
    if (error.name !== 'AbortError') fail()
  })
}

/** The first screen: a real clip that the visitor rewinds with a key of their own choice. */
export function Stage({ autoPlay = false, children }: { autoPlay?: boolean; children?: ReactNode }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stage = useRef<HTMLElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const initialTime = useRef(startTime)
  const release = useRef<number | undefined>(undefined)
  const [playing, setPlaying] = useState(false)
  const [ended, setEnded] = useState(false)
  const [holding, setHolding] = useState(false)
  const [time, setTime] = useState(startTime)
  const [failed, setFailed] = useState(false)
  const [rewindKey, setRewindKey] = useState<RewindKey>({ code: 'ArrowLeft', label: '←' })
  const [recording, setRecording] = useState(false)
  const [down, setDown] = useState(false)
  const [message, setMessage] = useState('')
  const touch = useSyncExternalStore(subscribeTouch, isTouch, () => false)

  const toggle = useCallback(() => {
    const video = videoRef.current
    if (!video || gesture.current) return
    if (video.paused) play(video, () => setFailed(true))
    else video.pause()
  }, [])

  const rewind = useCallback(() => {
    const video = videoRef.current!
    const ready = video.readyState >= HTMLMediaElement.HAVE_METADATA
    const from = ready ? video.currentTime : initialTime.current
    const to = Math.max(0, from - 10)
    const resume = video.ended
    if (ready) video.currentTime = to
    else {
      initialTime.current = to
      // load() aborts a pending play. Reuse the current request until loadedmetadata.
      if (video.paused && video.networkState !== HTMLMediaElement.NETWORK_LOADING) video.load()
    }
    if (resume) play(video, () => setFailed(true))
    setTime(to)
    setEnded(false)
    setRecording(false)
    setMessage(from - to > 9.9 ? '10 seconds back.' : 'Back at the start.')
    setDown(true)
    window.clearTimeout(release.current)
    release.current = window.setTimeout(() => setDown(false), 160)
  }, [])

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
      } else if (!cancelled && id === 'KeyK') toggle()
    },
    [toggle],
  )

  const begin = useCallback((id: Gesture['id']) => {
    if (gesture.current) return
    const video = videoRef.current!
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
  }, [end])

  function keyDown(event: KeyboardEvent) {
    if (withModifier(event) || recording) return
    const holdButton = (event.target as HTMLElement).closest('[data-hold]')
    if (holdButton && ['Enter', 'Space'].includes(event.code)) {
      event.preventDefault()
      if (!event.repeat) begin(event.code)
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
    }
  }, [end, cancel])

  useEffect(() => () => window.clearTimeout(release.current), [])

  // Both keys work without a click first, while the clip is on screen and focus is not elsewhere.
  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (withModifier(event) || event.repeat) return
      if (recording) {
        if (event.code === 'Tab') return
        event.preventDefault()
        event.stopPropagation()
        const next = readKey(event)
        if (event.code === 'Escape') {
          setRecording(false)
          setMessage('')
        } else if (event.code === 'KeyK') setMessage('K already plays and pauses. Try another key.')
        else if (!next) setMessage('Try a letter, a number or an arrow.')
        else {
          setRewindKey(next)
          setRecording(false)
          setMessage(`Now ${next.label} rewinds.`)
        }
        return
      }
      if (event.code !== rewindKey.code && event.code !== 'KeyK') return
      const target = event.target as Node
      if (target !== document.body && !stage.current!.contains(target)) return
      if (window.scrollY > stage.current!.offsetHeight * 0.7) return
      event.preventDefault()
      if (event.code === 'KeyK') begin(event.code)
      else rewind()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [recording, rewindKey, rewind, begin])

  // Play up to the moment the train is gone, unless the visitor asked for less motion or data.
  useEffect(() => {
    if (!autoPlay || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return
    if (videoRef.current) play(videoRef.current, () => {})
  }, [autoPlay])

  const press = touch ? 'Tap the key' : `Press ${rewindKey.label}`
  let hint = message || `${press} to go back 10 seconds.`
  if (ended) hint = `Missed the train? ${press}.`
  if (recording) hint = message || 'Press the key you want.'

  let status = playing ? 'Playing' : 'Paused'
  if (playing && holding) status = 'Playing at 2×'
  if (failed) status = 'Playback unavailable'

  const line = lines.find((item) => time >= item.from && time < item.to)

  return (
    <section
      ref={stage}
      id="demo"
      className="stage"
      aria-label="Try a shortcut"
      onKeyDown={keyDown}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) cancel()
      }}
    >
      <button
        type="button"
        className="picture"
        onClick={toggle}
        aria-label={playing ? 'Pause sample' : 'Play sample'}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          preload="none"
          poster="/assets/platform-poster.webp"
          src="/assets/platform.mp4"
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime = initialTime.current
          }}
          onPlay={() => {
            setPlaying(true)
            setEnded(false)
            setFailed(false)
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false)
            setEnded(true)
            setMessage('')
          }}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onError={() => setFailed(true)}
        />
      </button>
      {line && <p className="subtitle">{line.text}</p>}
      <div className="stage-copy">
        {children}
        <div className="try">
          <Button
            type="button"
            className="big-key"
            data-down={down || undefined}
            data-recording={recording || undefined}
            onClick={rewind}
            aria-label={`Rewind 10 seconds. Shortcut: ${rewindKey.label}`}
          >
            {rewindKey.label}
          </Button>
          <p className="hint" aria-live="polite">
            {hint}
          </p>
          <Button
            type="button"
            variant="link"
            className="change"
            onClick={() => {
              setMessage('')
              setRecording(!recording)
            }}
          >
            {recording ? 'Cancel' : 'Change this key'}
          </Button>
        </div>
      </div>
      <div className="transport">
        <Button type="button" variant="ghost" onClick={toggle}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {!touch && <Kbd>K</Kbd>} {playing ? 'Pause' : 'Play'}
        </Button>
        <Button
          type="button"
          variant="ghost"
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
          Hold {!touch && <Kbd>K</Kbd>} for 2×
        </Button>
        <span role="status">{status}</span>
      </div>
    </section>
  )
}
