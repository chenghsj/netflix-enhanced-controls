import { Easing, OffthreadVideo, interpolate, staticFile, useCurrentFrame } from 'remotion'

export const setupFrames = 372
export const handoffFrames = 24
const bounds = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
const ease = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { ...bounds, easing: Easing.inOut(Easing.cubic) })

export function QuickTourOpening() {
  const f = useCurrentFrame()
  const recordingSeconds = 0.35 + (f / 60) * 1.48
  const dialog = ease(recordingSeconds, 1.95, 2.55) * (1 - ease(recordingSeconds, 7.46, 8.01))
  const close = ease(recordingSeconds, 3.05, 4.1) * (1 - ease(recordingSeconds, 6.4, 7.22))
  const saved = ease(recordingSeconds, 7.62, 8.3)
  const scale = 0.77 + dialog * 0.2 + close * 0.04 + saved * 0.5
  const cx = 1020 - 60 * dialog - 194 * saved,
    cy = 452 + 26 * dialog
  const exit = ease(f, setupFrames, setupFrames + handoffFrames)
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#f8f7f2',
        opacity: 1 - exit,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: 93,
          top: 322,
          width: 751,
          transform: `translateX(${-35 * exit}px)`,
        }}
      >
        <div style={{ fontSize: 91, letterSpacing: -4.4, fontWeight: 735, lineHeight: 1.04 }}>
          Choose your own
          <br />
          Netflix shortcuts.
        </div>
        <div style={{ fontSize: 36, lineHeight: 1.32, color: '#58544e', marginTop: 29, maxWidth: 655 }}>
          Add <strong style={{ color: '#25231f' }}>K</strong> as a second key for Play / Pause in the
          extension’s settings.
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 883,
          top: 201,
          width: 944,
          height: 658,
          background: '#f5f1e7',
          border: '1px solid #d3cec3',
          borderRadius: 18,
          overflow: 'hidden',
          boxShadow: '0 16px 48px -23px #302a2450',
          transform: `translateX(${38 * exit}px)`,
        }}
      >
        <div
          style={{
            height: 62,
            display: 'flex',
            alignItems: 'center',
            padding: '0 24px',
            fontSize: 26,
            fontWeight: 620,
            background: '#fffefa',
            borderBottom: '1px solid #d9d5cc',
          }}
        >
          Extension settings
        </div>
        <div style={{ height: 596, overflow: 'hidden', position: 'relative' }}>
          <OffthreadVideo
            src={staticFile('overview/settings.mp4')}
            trimBefore={21}
            playbackRate={1.48}
            muted
            style={{
              position: 'absolute',
              left: 472 - cx * scale,
              top: 298 - cy * scale,
              width: 1920,
              height: 960,
              transformOrigin: 'top left',
              transform: `scale(${scale})`,
            }}
          />
        </div>
      </div>
    </div>
  )
}
