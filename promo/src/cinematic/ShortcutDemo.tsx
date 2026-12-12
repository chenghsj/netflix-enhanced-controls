import {
  AbsoluteFill,
  Freeze,
  Img,
  OffthreadVideo,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion'
import { brand } from '../brand'
import { filmStartSeconds } from '../quick-tour-edit'
import { clamp, demo, ground, movie, rewindSeconds, tapLength } from './edit'

const hintAsset = (name: string) => staticFile('cinematic/' + name + '.webp')
const bothEdges = (s: number, start: number, end: number) =>
  Math.min(clamp((s - start) / 0.07), clamp((end - s) / 0.15))

function Movie() {
  const { fps } = useVideoConfig()
  return (
    <>
      {movie.map(({ start, end, source, rate }) => {
        const clip = (
          <OffthreadVideo
            muted
            src={staticFile('quick-tour/chase.mp4')}
            trimBefore={Math.round(source * fps)}
            playbackRate={rate || 1}
            style={{ width: '100%', height: '100%', display: 'block' }}
          />
        )
        return (
          <Sequence
            key={start}
            from={Math.round(start * fps)}
            durationInFrames={Math.round(end * fps) - Math.round(start * fps)}
          >
            {rate === 0 ? <Freeze frame={0}>{clip}</Freeze> : clip}
          </Sequence>
        )
      })}
    </>
  )
}

function clock(source: number) {
  const seconds = Math.floor(filmStartSeconds + source)
  return (
    Math.floor(seconds / 60)
      .toString()
      .padStart(2, '0') +
    ':' +
    (seconds % 60).toString().padStart(2, '0')
  )
}

const jumpTo = movie[movie.length - 1].source

// Each callout anticipates one gesture and holds its result long enough to read.
const instructions = [
  {
    start: demo.pause - 0.7,
    end: demo.resume - 0.7,
    verb: 'Tap',
    key: 'K',
    effect: 'to pause',
    press: demo.pause - tapLength,
    lift: demo.pause,
    applied: demo.pause,
    result: 'Paused',
  },
  {
    start: demo.resume - 0.7,
    end: demo.hold - 0.4,
    verb: 'Tap',
    key: 'K',
    effect: 'to resume',
    press: demo.resume - tapLength,
    lift: demo.resume,
    applied: demo.resume,
    result: 'Playing at 1×',
  },
  {
    start: demo.hold - 0.4,
    end: demo.release - 0.35,
    verb: 'Hold',
    key: 'K',
    effect: 'for 2× speed',
    press: demo.hold,
    lift: demo.release,
    applied: demo.fast,
    result: 'Playing at 2×',
  },
  {
    start: demo.release - 0.35,
    end: demo.rewind - 0.5,
    verb: 'Release',
    key: 'K',
    effect: 'for normal speed',
    press: demo.hold,
    lift: demo.release,
    applied: demo.release,
    result: 'Playing at 1×',
  },
  {
    start: demo.rewind - 0.5,
    end: demo.rewind + 2.8,
    verb: 'Press',
    key: '←',
    effect: 'to rewind 10 seconds',
    press: demo.rewind,
    lift: demo.rewind + tapLength,
    applied: demo.rewind,
    result: clock(jumpTo + rewindSeconds) + ' → ' + clock(jumpTo),
  },
]

function Keycap({
  value,
  seconds,
  press,
  lift,
}: {
  value: string
  seconds: number
  press: number
  lift: number
}) {
  const down = Math.min(clamp((seconds - press) / 0.055), clamp((lift + 0.08 - seconds) / 0.08))
  // Leave a brief yellow afterimage on a tap. Physical travel ends with key-up.
  const light = Math.min(clamp((seconds - press) / 0.045), clamp((lift + 0.4 - seconds) / 0.4))
  const bg = [255, 249, 232].map((v, i) => Math.round(v + ([247, 201, 68][i] - v) * light)).join(',')
  return (
    <span
      style={{
        height: 112,
        width: 128,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        color: '#241f19',
        background: 'rgb(' + bg + ')',
        border: '4px solid #2b251d',
        borderRadius: 19,
        transform: `translateY(${10 * down}px)`,
        boxShadow: `0 ${12 - 10 * down}px 0 #2b251d`,
        font: '700 78px/1 Helvetica Neue, Arial, sans-serif',
        letterSpacing: '-.04em',
        paddingRight: 3,
      }}
    >
      {value}
    </span>
  )
}

export function ShortcutDemo() {
  const { fps } = useVideoConfig()
  const frame = useCurrentFrame()
  const s = frame / fps
  const current = movie.findLast((piece) => frame >= Math.round(piece.start * fps))!
  const source = current.source + (s - current.start) * current.rate
  const input = instructions.find((action) => s >= action.start && s < action.end)
  const tapAt = s >= demo.resume ? demo.resume : demo.pause
  const tapIcon = s >= demo.resume ? 'play' : 'pause'
  const tapHint = bothEdges(s, tapAt, tapAt + 0.62)
  const speedHint = bothEdges(s, demo.fast, demo.release + 0.12)
  const seekHint = bothEdges(s, demo.rewind, demo.rewind + 0.6)
  return (
    <AbsoluteFill
      style={{ background: ground, color: '#26221d', fontFamily: 'Helvetica Neue, Arial, sans-serif' }}
    >
      <div
        style={{
          position: 'absolute',
          left: 120,
          right: 120,
          top: 34,
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            fontSize: 35,
            fontWeight: 700,
            letterSpacing: '-.04em',
          }}
        >
          <Img src={staticFile('mark.png')} style={{ width: 52, height: 52 }} />
          {brand}
        </div>
        <div style={{ fontSize: 27, color: '#5d574d', fontWeight: 500 }}>
          {input && (input.key === '←' ? 'Default shortcut' : 'Custom playback shortcut')}
        </div>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 120,
          top: 118,
          width: 1680,
          height: (1680 * 682) / 1600,
          borderRadius: 16,
          overflow: 'hidden',
          background: '#191714',
          boxShadow: '0 12px 27px -11px #30271f66',
        }}
      >
        <Movie />
        {tapHint > 0 && (
          <Img
            src={hintAsset(tapIcon)}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 96.6,
              transform: 'translate(-50%,-50%)',
              opacity: tapHint,
            }}
          />
        )}
        {speedHint > 0 && (
          <Img
            src={hintAsset('fast')}
            style={{
              position: 'absolute',
              top: 21,
              left: '50%',
              width: 69,
              transform: 'translateX(-50%)',
              opacity: speedHint,
            }}
          />
        )}
        {seekHint > 0 && (
          <Img
            src={hintAsset('rewind')}
            style={{
              position: 'absolute',
              left: 50,
              top: '50%',
              width: 86,
              transform: 'translateY(-50%)',
              opacity: seekHint,
            }}
          />
        )}
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: 88,
            padding: '0 29px 18px',
            boxSizing: 'border-box',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            color: 'white',
            background: 'linear-gradient(transparent,rgba(0,0,0,.65))',
          }}
        >
          <span style={{ fontSize: 20 }}>Sintel (2010) · © Blender Foundation · CC BY 3.0</span>
          <span style={{ fontSize: 35, fontWeight: 600, lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>
            {clock(source)}
          </span>
        </div>
      </div>
      {input && (
        <div
          style={{
            position: 'absolute',
            left: 120,
            right: 120,
            top: 875,
            opacity: bothEdges(s, input.start, input.end),
            height: 136,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 25,
              fontSize: 62,
              fontWeight: 540,
              letterSpacing: '-.045em',
              whiteSpace: 'nowrap',
            }}
          >
            {input.verb}
            <Keycap value={input.key} seconds={s} press={input.press} lift={input.lift} />
            {input.effect}
          </div>
          <div
            style={{
              opacity: clamp((s - input.applied) / 0.1),
              borderLeft: '2px solid #b6ad9f',
              paddingLeft: 39,
              marginLeft: 35,
              minWidth: 295,
              textAlign: 'right',
              fontSize: 46,
              fontWeight: 590,
              letterSpacing: '-.04em',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {input.result}
          </div>
        </div>
      )}
    </AbsoluteFill>
  )
}
