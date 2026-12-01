import type { CSSProperties, ReactNode } from 'react'
import {
  AbsoluteFill,
  Audio,
  Composition,
  Easing,
  Freeze,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion'
import { beat, fps, length, playbackAt, shots } from './quick-tour-edit'
import { QuickTourOpening, setupFrames, handoffFrames } from './QuickTourOpening'

const ink = '#24221f'
const yellow = '#f6cf50'
const paper = '#f8f7f2'
const brand = 'Shortcut Override for Netflix'
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const
const box = (left: number, top: number, width?: number, height?: number): CSSProperties => ({
  position: 'absolute',
  left,
  top,
  width,
  height,
})
const move = (f: number, a: number, b: number) =>
  interpolate(f, [a, b], [0, 1], { ...clamp, easing: Easing.bezier(0.4, 0, 0.19, 1) })
const mix = (a: number, b: number, p: number) => a + (b - a) * p
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`
const noteStarts = [0, beat.speedScene, beat.seekScene, beat.pipScene, beat.outro]
const notes = [
  ['Tap to pause.', 'K now works alongside Space.'],
  ['Hold the same key to watch at 2×.', 'Release it to return to normal speed.'],
  ['Catch the line you missed.', 'Here, the left arrow is set to rewind 3 seconds.'],
  ['Take notes while the movie plays.', 'P opens Picture-in-Picture with subtitles on Chrome and Edge.'],
]

function phaseOpacity(f: number, i: number) {
  const incoming = i === 0 ? 1 : move(f, noteStarts[i] + 9, noteStarts[i] + 34)
  return incoming * (1 - move(f, noteStarts[i + 1], noteStarts[i + 1] + 17))
}

function Wordmark({ end, opening }: { end: number; opening: boolean }) {
  const disappear = move(end, 0, 1)
  return (
    <>
      <Img
        src={staticFile('mark.png')}
        style={{
          ...box(mix(85, 893, end), mix(48, 264, end), mix(64, 134, end), mix(64, 134, end)),
          zIndex: 5,
        }}
      />
      <div
        style={{
          ...box(164, 61),
          fontWeight: 680,
          fontSize: 36,
          letterSpacing: -1.25,
          opacity: 1 - disappear,
        }}
      >
        {brand}
      </div>
      <div
        style={{
          position: 'absolute',
          right: 95,
          top: 75,
          fontSize: 23,
          color: '#68645e',
          fontWeight: 520,
          opacity: 1 - disappear,
        }}
      >
        {opening ? 'Browser extension' : 'Playback demo · Sintel'}
      </div>
    </>
  )
}

function Shortcut({ f, index }: { f: number; index: number }) {
  const labels = ['K', 'K', '←', 'P']
  const tap = (start: number) => move(f, start, start + 3) * (1 - move(f, start + 6, start + 14))
  const down = [
    Math.max(tap(beat.pause), tap(beat.resume)),
    move(f, beat.hold, beat.hold + 5) * (1 - move(f, beat.release, beat.release + 8)),
    tap(beat.rewind),
    tap(beat.pip),
  ][index]
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
      <div
        style={{
          width: 107,
          height: 78,
          border: '2px solid #302d26',
          borderRadius: 13,
          display: 'grid',
          placeItems: 'center',
          background: down > 0.15 ? yellow : '#fffefa',
          boxShadow: `0 ${7 - down * 5}px 0 #3f3a2f`,
          transform: `translateY(${5 * down}px)`,
          fontSize: 48,
          lineHeight: 1,
          fontWeight: 640,
        }}
      >
        {labels[index]}
      </div>
    </div>
  )
}

function Captions({ f }: { f: number }) {
  return (
    <>
      {notes.map(([heading, detail], i) => {
        const alpha = phaseOpacity(f, i)
        if (alpha === 0) return null
        const enter = i ? 1 - move(f, noteStarts[i] + 9, noteStarts[i] + 34) : 0
        const leave = move(f, noteStarts[i + 1], noteStarts[i + 1] + 17)
        return (
          <div
            key={heading}
            style={{
              ...box(231, 833, 1575, 175),
              opacity: alpha,
              transform: `translateY(${22 * enter - 16 * leave}px)`,
            }}
          >
            <div style={{ fontSize: 76, fontWeight: 730, letterSpacing: -3.6, lineHeight: 1.1 }}>
              {heading}
            </div>
            <div style={{ marginTop: 14, fontSize: 34, color: '#595650', letterSpacing: -0.55 }}>
              {detail}
            </div>
            <div style={{ position: 'absolute', left: -140, top: 9 }}>
              <Shortcut f={f} index={i} />
            </div>
          </div>
        )
      })}
    </>
  )
}

function Sheet({ name, style, children }: { name: string; style: CSSProperties; children: ReactNode }) {
  return (
    <div
      style={{
        position: 'absolute',
        overflow: 'hidden',
        borderRadius: 18,
        background: '#fbfaf5',
        border: '1px solid #d2cec3',
        boxShadow: '0 15px 46px -25px #34302666',
        ...style,
      }}
    >
      <div
        style={{
          height: 54,
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '0 20px',
          background: '#fffefa',
          borderBottom: '1px solid #d5d1c8',
          fontSize: 23,
          fontWeight: 600,
        }}
      >
        <svg width="25" height="26" viewBox="0 0 25 26" aria-hidden="true">
          <path
            d="M4 3h17v20H4z M8 9h9 M8 13h9 M8 17h6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
        {name}
      </div>
      {children}
    </div>
  )
}

function BackgroundTab({ f }: { f: number }) {
  const reveal = move(f, beat.pip - 5, beat.pip + 49)
  if (!reveal) return null
  const quote = '“Get him, Scales! Come on!”'
  const typed = Math.floor(interpolate(f, [beat.pip + 56, beat.pip + 178], [0, quote.length], clamp))
  return (
    <Sheet
      name="Notes"
      style={{
        ...box(171, 149, 1578, 631),
        opacity: reveal,
        transform: `translateY(${22 * (1 - reveal)}px) scale(${0.96 + 0.04 * reveal})`,
        transformOrigin: '50% 60%',
      }}
    >
      <div style={{ height: 578, background: '#fffefa', padding: '68px 115px' }}>
        <div style={{ fontSize: 65, fontWeight: 680, letterSpacing: -2.4 }}>Movie notes</div>
        <div style={{ width: 735, height: 1, background: '#dedbd2', margin: '23px 0 38px' }} />
        <div style={{ fontSize: 33, fontWeight: 620, marginBottom: 16 }}>Favorite line from Sintel</div>
        <div style={{ fontFamily: 'Georgia,serif', fontSize: 39, color: '#444039', minHeight: 48 }}>
          {quote.slice(0, typed)}
          <span
            style={{
              display: 'inline-block',
              width: 2,
              height: 38,
              verticalAlign: '-6px',
              marginLeft: 4,
              background: typed < quote.length ? '#584f40' : 'transparent',
            }}
          />
        </div>
      </div>
    </Sheet>
  )
}

function MovieStrip() {
  return (
    <>
      {shots.map((shot) => {
        const media = (
          <OffthreadVideo
            src={staticFile('quick-tour/chase.mp4')}
            trimBefore={shot.start}
            playbackRate={shot.rate || 1}
            muted
            style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          />
        )
        return (
          <Sequence key={shot.from} from={shot.from} durationInFrames={shot.to - shot.from}>
            {shot.rate === 0 ? <Freeze frame={0}>{media}</Freeze> : media}
          </Sequence>
        )
      })}
    </>
  )
}

function Player({ f }: { f: number }) {
  const pip = move(f, beat.pip, beat.pip + 59)
  const x = mix(250, 1040, pip),
    y = mix(131, 437, pip),
    w = mix(1420, 682, pip)
  const videoHeight = (w * 818) / 1920
  const player = playbackAt(f)
  const paused = player.rate === 0
  const sub = player.seconds >= 250.35 && player.seconds < 253.85
  const rewound = move(f, beat.rewind, beat.rewind + 5) * (1 - move(f, beat.rewind + 60, beat.rewind + 78))
  const startRewind = playbackAt(beat.rewind - 1).seconds + 1 / fps
  const transportH = mix(67, 0, pip)
  const sourceFraction = (player.seconds - 241.4) / 13.45
  return (
    <div
      style={{
        ...box(x, y, w, videoHeight + transportH),
        borderRadius: mix(18, 12, pip),
        background: '#151514',
        overflow: 'hidden',
        boxShadow: `0 ${Math.round(12 + pip * 8)}px ${Math.round(48 - pip * 10)}px -12px #211b144a,0 0 0 1px #24221f35`,
      }}
    >
      <div style={{ position: 'relative', width: w, height: videoHeight, overflow: 'hidden' }}>
        <MovieStrip />
        {player.rate === 2 && (
          <div
            style={{
              position: 'absolute',
              left: 28,
              top: 25,
              padding: '8px 15px',
              borderRadius: 8,
              background: '#151411de',
              color: '#fff',
              fontWeight: 650,
              fontSize: 29,
            }}
          >
            2× speed
          </div>
        )}
        {sub && (
          <div
            style={{ position: 'absolute', left: 0, right: 0, bottom: mix(31, 14, pip), textAlign: 'center' }}
          >
            <span
              style={{
                background: '#0c0b0ad9',
                color: '#fff',
                padding: '3px 11px 5px',
                borderRadius: 4,
                fontWeight: 600,
                fontSize: mix(36, 29, pip),
              }}
            >
              Get him, Scales! Come on!
            </span>
          </div>
        )}
        {paused && (
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
            <div
              style={{
                width: 88,
                height: 88,
                borderRadius: '50%',
                background: '#111b',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <svg width="40" height="40" viewBox="0 0 40 40">
                <path d="M11 6L32 20L11 34Z" fill="white" />
              </svg>
            </div>
          </div>
        )}
        {rewound > 0 && (
          <div
            style={{
              position: 'absolute',
              top: 27,
              left: 28,
              background: '#12110fe6',
              color: 'white',
              borderRadius: 10,
              padding: '9px 17px',
              fontSize: 29,
              fontWeight: 650,
              opacity: rewound,
              transform: `translateX(${10 * (1 - rewound)}px)`,
            }}
          >
            {clock(startRewind)} → {clock(startRewind - 3)} · −3 sec
          </div>
        )}
      </div>
      {pip < 1 && (
        <div
          style={{
            height: transportH,
            padding: '0 27px',
            display: 'flex',
            alignItems: 'center',
            gap: 21,
            color: '#fff',
            opacity: 1 - pip,
            overflow: 'hidden',
          }}
        >
          <svg width="25" height="25" viewBox="0 0 25 25" style={{ flexShrink: 0 }}>
            {paused ? (
              <path d="M6 2L22 12.5L6 23Z" fill="white" />
            ) : (
              <path d="M5 4h5v17H5zm10 0h5v17h-5z" fill="white" />
            )}
          </svg>
          <span style={{ fontSize: 26, fontWeight: 570, fontVariantNumeric: 'tabular-nums' }}>
            {clock(player.seconds)}
          </span>
          <div style={{ position: 'relative', height: 5, flex: 1, borderRadius: 4, background: '#555452' }}>
            <div
              style={{ height: 5, borderRadius: 4, width: `${sourceFraction * 100}%`, background: '#e9e7e0' }}
            />
            {rewound > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: `${((startRewind - 3 - 241.4) / 13.45) * 100}%`,
                  width: `${(3 / 13.45) * 100}%`,
                  height: 5,
                  background: yellow,
                  opacity: rewound,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                left: `${sourceFraction * 100}%`,
                top: -4,
                width: 13,
                height: 13,
                transform: 'translateX(-50%)',
                borderRadius: '50%',
                background: '#fff',
              }}
            />
          </div>
          <span
            style={{
              minWidth: 64,
              textAlign: 'center',
              fontSize: 27,
              fontWeight: 650,
              lineHeight: '38px',
              borderRadius: 6,
              color: player.rate === 2 ? '#231e12' : 'white',
              background: player.rate === 2 ? yellow : 'transparent',
            }}
          >
            {player.rate === 2 ? '2×' : '1×'}
          </span>
        </div>
      )}
    </div>
  )
}

function QuickTour() {
  const absolute = useCurrentFrame()
  const f = absolute - setupFrames
  const end = move(f, beat.outro, beat.movieExit + 8)
  return (
    <AbsoluteFill
      style={{
        fontFamily: '"Helvetica Neue",Helvetica,Arial,sans-serif',
        background: paper,
        color: ink,
        overflow: 'hidden',
      }}
    >
      <Sequence from={setupFrames} durationInFrames={beat.movieExit}>
        <AbsoluteFill
          style={{
            opacity: 1 - move(f, beat.outro, beat.movieExit),
            transform: `translateY(${-17 * end}px) scale(${1 - 0.035 * end})`,
          }}
        >
          <BackgroundTab f={f} />
          <Player f={f} />
        </AbsoluteFill>
      </Sequence>
      {f >= 0 && <Captions f={f} />}
      {absolute < setupFrames + handoffFrames && <QuickTourOpening />}
      <Wordmark end={end} opening={f < 0} />
      {f >= beat.outro && (
        <AbsoluteFill
          style={{
            alignItems: 'center',
            textAlign: 'center',
            opacity: move(f, beat.outro + 18, beat.movieExit + 19),
            transform: `translateY(${20 * (1 - end)}px)`,
          }}
        >
          <div style={{ marginTop: 444, fontSize: 85, fontWeight: 715, letterSpacing: -3.8 }}>{brand}</div>
          <div style={{ fontSize: 40, marginTop: 32, fontWeight: 570 }}>
            Find it in your browser’s extension store.
          </div>
          <div style={{ fontSize: 28, marginTop: 21, color: '#656158' }}>
            Chrome&nbsp; · &nbsp;Edge&nbsp; · &nbsp;Firefox
          </div>
          <div
            style={{ position: 'absolute', bottom: 32, left: 0, right: 0, fontSize: 18, color: '#625e57' }}
          >
            Sintel · © copyright Blender Foundation | durian.blender.org · Edited under CC BY 3.0 ·
            creativecommons.org/licenses/by/3.0/
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('quick-tour/guided-mix.m4a')} />
    </AbsoluteFill>
  )
}

export function QuickTourComposition() {
  return (
    <Composition
      id="QuickTour"
      component={QuickTour}
      width={1920}
      height={1080}
      fps={fps}
      durationInFrames={setupFrames + length}
    />
  )
}
