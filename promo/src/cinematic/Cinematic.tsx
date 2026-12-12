import { useLayoutEffect, useRef } from 'react'
import {
  AbsoluteFill,
  Audio,
  Composition,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  useDelayRender,
  useVideoConfig,
} from 'remotion'
import { brand } from '../brand'
import { clamp, cues, duration, ground, demo, setups, type Setup } from './edit'
import { createLens } from './lens'
import { ShortcutDemo } from './ShortcutDemo'

const asset = (name: string) => staticFile('cinematic/' + name)
const smooth = (a: number, b: number, s: number) => {
  const t = clamp((s - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function InterfaceShot({ shot }: { shot: Setup }) {
  const frame = useCurrentFrame()
  const { fps, width, height } = useVideoConfig()
  const { delayRender, continueRender, cancelRender } = useDelayRender()
  const surface = useRef<HTMLCanvasElement>(null)
  const lens = useRef<Awaited<ReturnType<typeof createLens>> | null>(null)
  const current = useRef(frame)
  useLayoutEffect(() => {
    const wait = delayRender('Photographing ' + shot.plates[0].name)
    let active = true
    createLens(surface.current!, shot, (name) => asset(name + '.webp'))
      .then((renderer) => {
        if (active) {
          lens.current = renderer
          renderer.render(current.current / fps, fps)
        } else renderer.dispose()
        continueRender(wait)
      })
      .catch((error) => cancelRender(error))
    return () => {
      active = false
      lens.current?.dispose()
      lens.current = null
    }
  }, [shot, fps, delayRender, continueRender, cancelRender])
  useLayoutEffect(() => {
    current.current = frame
    lens.current?.render(frame / fps, fps)
  }, [frame, fps])
  return <canvas ref={surface} width={width} height={height} style={{ width: '100%', height: '100%' }} />
}

function Ending() {
  const { fps } = useVideoConfig()
  const time = useCurrentFrame() / fps
  const enter = smooth(0, 0.8, time)
  const copy = time < 4.5
  return (
    <AbsoluteFill
      style={{
        background: ground,
        justifyContent: 'center',
        alignItems: 'center',
        color: '#251f19',
        fontFamily: 'Helvetica Neue, Arial, sans-serif',
      }}
    >
      {copy ? (
        <div
          style={{
            fontSize: 96,
            lineHeight: 1.14,
            fontWeight: 500,
            letterSpacing: '-.05em',
            filter: `blur(${16 * (1 - enter)}px)`,
            opacity: enter,
          }}
        >
          Your keys. Your pace.
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 30 }}>
          <Img src={staticFile('mark.png')} style={{ width: 116, height: 116 }} />
          <span style={{ fontSize: 64, fontWeight: 700, letterSpacing: '-.05em' }}>
            {brand}
          </span>
        </div>
      )}
    </AbsoluteFill>
  )
}

function Film() {
  const { fps, width } = useVideoConfig()
  const stage = (child: React.ReactNode) => (
    <div
      style={{
        width: 1920,
        height: 1080,
        position: 'absolute',
        transformOrigin: 'top left',
        transform: `scale(${width / 1920})`,
      }}
    >
      {child}
    </div>
  )
  return (
    <AbsoluteFill style={{ background: ground }}>
      {setups.map((shot) => (
        <Sequence key={shot.start} from={shot.start * fps} durationInFrames={(shot.end - shot.start) * fps}>
          <InterfaceShot shot={shot} />
        </Sequence>
      ))}
      <Sequence from={demo.start * fps} durationInFrames={(demo.end - demo.start) * fps}>
        {stage(<ShortcutDemo />)}
      </Sequence>
      <Sequence from={demo.end * fps}>{stage(<Ending />)}</Sequence>
      {cues.map(([s, sound]) => (
        <Sequence key={s} from={Math.round(s * fps)} durationInFrames={Math.ceil(0.1 * fps)}>
          <Audio src={asset(sound + '.wav')} />
        </Sequence>
      ))}
    </AbsoluteFill>
  )
}

export function CinematicCompositions() {
  return (
    <>
      <Composition
        id="CinematicPreview"
        component={Film}
        width={960}
        height={540}
        fps={30}
        durationInFrames={duration * 30}
      />
      <Composition
        id="Cinematic"
        component={Film}
        width={1920}
        height={1080}
        fps={60}
        durationInFrames={duration * 60}
      />
    </>
  )
}
