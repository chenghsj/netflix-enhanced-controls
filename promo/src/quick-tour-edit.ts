export const fps = 60
export const length = 18 * fps
export const filmStartSeconds = 241.4

export const beat = {
  pause: 60,
  resume: 126,
  speedScene: 167,
  hold: 220,
  doubleSpeed: 235,
  release: 379,
  seekScene: 388,
  rewind: 505,
  pipScene: 603,
  pip: 654,
  outro: 868,
  movieExit: 906,
} as const

// Source positions are in composition frames relative to the start of the film excerpt.
const pausedFrames = beat.resume - beat.pause
const gainedFrames = beat.release - beat.doubleSpeed
const rewindFrames = 3 * fps
const normalAt = (frame: number) => frame - pausedFrames + gainedFrames
export const shots = [
  { from: 0, to: beat.pause, start: 0, rate: 1 },
  { from: beat.pause, to: beat.resume, start: beat.pause, rate: 0 },
  { from: beat.resume, to: beat.doubleSpeed, start: beat.pause, rate: 1 },
  { from: beat.doubleSpeed, to: beat.release, start: beat.doubleSpeed - pausedFrames, rate: 2 },
  { from: beat.release, to: beat.rewind, start: normalAt(beat.release), rate: 1 },
  { from: beat.rewind, to: beat.movieExit, start: normalAt(beat.rewind) - rewindFrames, rate: 1 },
]

export function playbackAt(frame: number) {
  const shot = shots.find((s) => frame < s.to) ?? shots[shots.length - 1]
  const position = shot.start + (Math.min(frame, shot.to) - shot.from) * shot.rate
  return { seconds: filmStartSeconds + position / fps, rate: shot.rate }
}
