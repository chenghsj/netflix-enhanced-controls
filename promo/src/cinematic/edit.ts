export const duration = 48
export const ground = '#eae7e1'
export const clamp = (v: number) => Math.max(0, Math.min(1, v))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

type Point = readonly [number, number]
type Plate = { at: number; name: string; dissolve?: number }
export type Setup = {
  start: number
  end: number
  size: Point
  focus: readonly [Point, Point]
  aim: Point
  scale: number
  pitch: number
  roll: number
  yaw: number
  plates: Plate[]
}

// Focus coordinates are measured in CSS pixels on the extension's own viewport.
const popup = [416, 568] as const
const options = [1080, 750] as const
export const setups: Setup[] = [
  {
    start: 0,
    end: 3,
    size: popup,
    focus: [
      [132, 31],
      [251, 110],
    ],
    aim: [0.49, 0.47],
    scale: 4.15,
    pitch: 35,
    roll: -13,
    yaw: 7,
    plates: [
      { at: 0, name: 'popup' },
      { at: 2.72, name: 'popup-press', dissolve: 0.08 },
    ],
  },
  {
    start: 3,
    end: 9,
    size: options,
    focus: [
      [346, 307],
      [505, 284],
    ],
    aim: [0.43, 0.46],
    scale: 3.4,
    pitch: 32,
    roll: 11,
    yaw: -7,
    plates: [
      { at: 0, name: 'playback' },
      { at: 3.28, name: 'record', dissolve: 0.18 },
    ],
  },
  {
    start: 9,
    end: 14,
    size: options,
    focus: [
      [443, 419],
      [524, 397],
    ],
    aim: [0.47, 0.53],
    scale: 4.55,
    pitch: 38,
    roll: -12,
    yaw: 8,
    plates: [
      { at: 0, name: 'record' },
      { at: 0.72, name: 'listen', dissolve: 0.12 },
      { at: 2.65, name: 'bound' },
    ],
  },
  {
    start: 14,
    end: 17,
    size: options,
    focus: [
      [647, 515],
      [669, 530],
    ],
    aim: [0.57, 0.54],
    scale: 5.7,
    pitch: 42,
    roll: 15,
    yaw: -9,
    plates: [
      { at: 0, name: 'bound' },
      { at: 2.69, name: 'save-press', dissolve: 0.07 },
    ],
  },
  {
    start: 17,
    end: 23,
    size: options,
    focus: [
      [326, 379],
      [498, 324],
    ],
    aim: [0.44, 0.48],
    scale: 3.4,
    pitch: 34,
    roll: -12,
    yaw: 6,
    plates: [
      { at: 0, name: 'saved' },
      { at: 2.48, name: 'speed', dissolve: 0.17 },
    ],
  },
  {
    start: 23,
    end: 26,
    size: popup,
    focus: [
      [260, 180],
      [317, 181],
    ],
    aim: [0.56, 0.49],
    scale: 4.05,
    pitch: 36,
    roll: 12,
    yaw: -6,
    plates: [{ at: 0, name: 'popup-saved' }],
  },
]

// Gesture times are relative to the continuous playback demo.
export const demo = {
  start: 26,
  end: 39.5,
  source: 1.8,
  pause: 1.2,
  resume: 3.2,
  hold: 4.95,
  fast: 5.2,
  release: 8.1,
  rewind: 10.3,
}
export const tapLength = 0.2
export const rewindSeconds = 10

type PlaybackCut = { at: number; rate: number; jump?: number }
export type MoviePiece = { start: number; end: number; source: number; rate: number }

function cutMovie(source: number, end: number, cuts: PlaybackCut[]): MoviePiece[] {
  return cuts.map((cut, index) => {
    source += cut.jump ?? 0
    const next = cuts[index + 1]?.at ?? end
    const piece = { start: cut.at, end: next, source, rate: cut.rate }
    source += (next - cut.at) * cut.rate
    return piece
  })
}

export const movie = cutMovie(demo.source, demo.end - demo.start, [
  { at: 0, rate: 1 },
  { at: demo.pause, rate: 0 },
  { at: demo.resume, rate: 1 },
  { at: demo.fast, rate: 2 },
  { at: demo.release, rate: 1 },
  { at: demo.rewind, rate: 1, jump: -rewindSeconds },
])

export const cues: ReadonlyArray<readonly [number, string]> = [
  [2.72, 'click'],
  [6.28, 'click'],
  [9.72, 'click'],
  [11.65, 'key-down'],
  [11.77, 'key-up'],
  [16.69, 'click'],
  [19.48, 'click'],
  [demo.start + demo.pause - tapLength, 'key-down'],
  [demo.start + demo.pause, 'key-up'],
  [demo.start + demo.resume - tapLength, 'key-down'],
  [demo.start + demo.resume, 'key-up'],
  [demo.start + demo.hold, 'key-down'],
  [demo.start + demo.release, 'key-up'],
  [demo.start + demo.rewind, 'key-down'],
  [demo.start + demo.rewind + tapLength, 'key-up'],
]
