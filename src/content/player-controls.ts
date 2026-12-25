import { findSkipIntroButton } from './dom-utils'

const SKIP_BUTTON_TIMEOUT_MS = 1500
const VISIBILITY_CHECK_INTERVAL_MS = 100

// Netflix unmounts the controls while idle. It mounts them for a pointer move
// that reaches the player and differs from the last position it saw, so send
// two positions. Other player layouts listen for mouse moves on the root.
export const revealPlayerControls = (doc: Document) => {
  const root = doc.querySelector<HTMLElement>('.watch-video, [data-uia="player"]')
  if (!root) return
  const player = doc.querySelector<HTMLElement>('[data-uia="player"]') ?? root
  const rect = root.getBoundingClientRect()
  const clientX = rect.x + rect.width / 2
  const clientY = rect.y + rect.height / 2
  for (const offset of [0, 1]) {
    player.dispatchEvent(new PointerEvent('pointermove', {
      bubbles: true, pointerType: 'mouse', isPrimary: true, clientX: clientX + offset, clientY,
    }))
  }
  root.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX, clientY }))
}

// Netflix also unmounts the skip button with idle controls. Reveal them and
// report the button once it is usable, unless the request is superseded.
export const waitForSkipIntroButton = (
  targetDoc: Document,
  isCurrent: () => boolean,
  onReady: (button: HTMLElement) => void,
): void => {
  const watchPath = document.location.pathname
  if (!/^\/watch\/[^/]+/.test(watchPath)) return

  const stop = () => {
    observer.disconnect()
    window.clearInterval(visibilityTimer)
    window.clearTimeout(timeout)
  }
  const scan = () => {
    if (!isCurrent() || document.location.pathname !== watchPath) {
      stop()
      return
    }
    const button = findSkipIntroButton(targetDoc)
    if (!button) return
    stop()
    onReady(button)
  }
  const observer = new MutationObserver(scan)
  observer.observe(document, { subtree: true, childList: true })
  // CSS transitions can reveal the button without changing the DOM.
  const visibilityTimer = window.setInterval(scan, VISIBILITY_CHECK_INTERVAL_MS)
  const timeout = window.setTimeout(stop, SKIP_BUTTON_TIMEOUT_MS)
  revealPlayerControls(document)
}
