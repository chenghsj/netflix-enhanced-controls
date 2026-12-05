const dialog = document.querySelector('dialog')
const filmPlayer = dialog.querySelector('.film-player')
const filmTemplate = dialog.querySelector('[data-film-player]')
const trailer = document.querySelector('[data-film]')
const area = document.querySelector('[data-demo]')
const player = area.querySelector('.viewport')
const sample = player.querySelector('video')
const status = area.querySelector('.status')
const clock = area.querySelector('[data-time]')
const controls = Object.fromEntries(
  [...area.querySelectorAll('[data-action]')].map((b) => [b.dataset.action, b]),
)
const primary = document.querySelector('[data-install]')
const browser = /Edg\//.test(navigator.userAgent)
  ? 'Edge'
  : /Firefox\//.test(navigator.userAgent)
    ? 'Firefox'
    : 'Chrome'
const mobile =
  navigator.userAgentData?.mobile ||
  /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const store = [...document.querySelectorAll('.store')].find((a) => a.textContent.trim() === browser)
if (mobile) {
  primary.href = '#install'
  primary.querySelector('span').textContent = 'Choose a browser'
  primary.querySelector('img').remove()
  document.querySelector('.others').textContent =
    'For Chrome, Edge and Firefox on desktop.'
} else if (store) {
  primary.href = store.href
  primary.querySelector('span').textContent = 'Add to ' + browser
  primary.querySelector('img').src = store.querySelector('img').src
  const others = document.querySelector('.others')
  const alternatives = [...document.querySelectorAll('.store')]
    .filter((a) => a !== store)
    .map((a) => {
      const link = document.createElement('a')
      link.href = a.href
      link.textContent = a.textContent.trim()
      return link
    })
  others.replaceChildren(
    others.querySelector('span'),
    ' ',
    alternatives[0],
    ' and ',
    alternatives[1],
  )
}

trailer.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !dialog.showModal) return
  event.preventDefault()
  sample.pause()
  dialog.showModal()
  filmPlayer.replaceChildren(filmTemplate.content.cloneNode(true))
})
dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close())
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect()
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      dialog.close()
  }
})
dialog.addEventListener('close', () => {
  filmPlayer.replaceChildren()
  trailer.focus({ preventScroll: true })
})

let pendingLoad
function ready() {
  if (sample.readyState >= 1) return Promise.resolve()
  if (!pendingLoad)
    pendingLoad = new Promise((resolve, reject) => {
      const cleanup = () => {
        sample.removeEventListener('loadedmetadata', loaded)
        sample.removeEventListener('error', failed)
        pendingLoad = undefined
      }
      const loaded = () => {
        cleanup()
        sample.currentTime = Math.min(10.1, sample.duration)
        resolve()
      }
      const failed = () => {
        cleanup()
        reject(new Error('media'))
      }
      sample.addEventListener('loadedmetadata', loaded)
      sample.addEventListener('error', failed)
      sample.load()
    })
  return pendingLoad
}
function mediaError() {
  status.textContent = area.dataset.failed
}
function showState() {
  area.classList.toggle('is-playing', !sample.paused)
  status.textContent = sample.paused
    ? area.dataset.paused
    : sample.playbackRate === 2
      ? area.dataset.doubled
      : area.dataset.playing
}
sample.addEventListener('play', showState)
sample.addEventListener('pause', showState)
sample.addEventListener('ratechange', showState)
sample.addEventListener('timeupdate', () => {
  const t = Math.floor(sample.currentTime)
  clock.textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
})
sample.addEventListener('error', mediaError)
async function toggle() {
  await ready()
  if (sample.paused) {
    if (sample.ended) sample.currentTime = 0
    await sample.play()
  } else sample.pause()
}
let flashTimer
function flash(button) {
  button.classList.add('active')
  window.setTimeout(() => button.classList.remove('active'), 180)
}
async function rewind() {
  await ready()
  const by = Math.min(10, sample.currentTime)
  sample.currentTime -= by
  flash(controls.back)
  status.textContent = area.dataset.rewound + ' ' + Math.round(by) + 's'
  clearTimeout(flashTimer)
  flashTimer = setTimeout(showState, 1100)
}
let gesture
function begin(id, tapOnRelease) {
  if (gesture) return
  const g = { id, tapOnRelease, wasPaused: sample.paused, speed: sample.playbackRate, applied: false }
  gesture = g
  ready().catch(mediaError)
  g.timer = window.setTimeout(async () => {
    try {
      await ready()
      if (gesture !== g) return
      g.applied = true
      controls.hold.classList.add('active')
      sample.playbackRate = 2
      await sample.play()
    } catch {
      if (gesture === g) {
        end(id, true)
        mediaError()
      }
    }
  }, 250)
}
function end(id, cancel = false) {
  const g = gesture
  if (!g || g.id !== id) return
  gesture = undefined
  clearTimeout(g.timer)
  controls.hold.classList.remove('active')
  if (g.applied) {
    sample.playbackRate = g.speed
    if (g.wasPaused) sample.pause()
  } else if (!cancel && g.tapOnRelease) {
    flash(controls.tap)
    toggle().catch(mediaError)
  } else if (!cancel) status.textContent = 'Hold the button for 2×'
}
controls.hold.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  controls.hold.setPointerCapture(e.pointerId)
  begin(e.pointerId, false)
})
controls.hold.addEventListener('pointerup', (e) => end(e.pointerId))
controls.hold.addEventListener('pointercancel', (e) => end(e.pointerId, true))
controls.hold.addEventListener('lostpointercapture', (e) => end(e.pointerId, true))
player.addEventListener('click', () => {
  flash(controls.tap)
  toggle().catch(mediaError)
})
controls.tap.addEventListener('click', () => {
  flash(controls.tap)
  toggle().catch(mediaError)
})
controls.back.addEventListener('click', () => rewind().catch(mediaError))
area.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
  if (e.code === 'KeyK' || (e.target === controls.hold && ['Enter', 'Space'].includes(e.code))) {
    e.preventDefault()
    if (!e.repeat) begin(e.code, e.code === 'KeyK')
  } else if (e.code === 'ArrowLeft') {
    e.preventDefault()
    if (!e.repeat) rewind().catch(mediaError)
  }
})
window.addEventListener('keyup', (e) => {
  if (gesture?.id === e.code) {
    e.preventDefault()
    end(e.code)
  }
})
function cancelGesture() {
  if (gesture) end(gesture.id, true)
}
window.addEventListener('blur', cancelGesture)
area.addEventListener('focusout', (e) => {
  if (!area.contains(e.relatedTarget)) cancelGesture()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelGesture()
    sample.pause()
    const frame = filmPlayer.querySelector('iframe')
    frame?.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
      new URL(frame.src).origin,
    )
  }
})
