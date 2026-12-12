import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Expand, Play, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EXTENSION_NAME } from '@/shared/extension-name'

const filmUrl = 'https://www.youtube.com/watch?v=tpnYxf8SP7E'

type MediaDialogProps = {
  title: string
  trigger: (open: () => void) => ReactNode
  children: ReactNode
}

// Native modal focus and scroll handling avoid injecting styles into the strict static site.
function MediaDialog({ title, trigger, children }: MediaDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [opened, setOpened] = useState(false)
  const titleId = useId()

  useEffect(() => {
    if (opened) dialog.current?.showModal()
  }, [opened])

  return (
    <>
      {trigger(() => setOpened(true))}
      <dialog
        ref={dialog}
        className="media-dialog"
        aria-labelledby={titleId}
        onClose={() => setOpened(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close()
        }}
      >
        <div>
          <header>
            <h2 id={titleId}>{title}</h2>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden="true" />
            </Button>
          </header>
          {opened && children}
        </div>
      </dialog>
    </>
  )
}

export function Film({ onPlay }: { onPlay: () => void }) {
  const film = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    function pauseWhenHidden() {
      if (document.hidden) film.current?.pause()
    }
    document.addEventListener('visibilitychange', pauseWhenHidden)
    return () => document.removeEventListener('visibilitychange', pauseWhenHidden)
  }, [])

  return (
    <MediaDialog
      title={EXTENSION_NAME}
      trigger={(open) => (
        <Button asChild size="lg" variant="secondary">
          <a
            href={filmUrl}
            aria-haspopup="dialog"
            onClick={(event) => {
              if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
              if (!window.HTMLDialogElement?.prototype.showModal) return
              event.preventDefault()
              onPlay()
              open()
            }}
          >
            <Play data-icon="inline-start" fill="currentColor" /> Watch video
          </a>
        </Button>
      )}
    >
      <video
        ref={film}
        aria-label="Product overview"
        controls
        autoPlay
        playsInline
        src="/assets/overview.mp4"
        poster="/assets/film-poster.webp"
      />
      <a className="text-link" href={filmUrl} target="_blank" rel="noopener">
        Watch on YouTube <ArrowUpRight className="size-4" aria-hidden="true" />
      </a>
    </MediaDialog>
  )
}

export function SettingsPreview() {
  const image = (
    <img
      src="/assets/settings.webp"
      loading="lazy"
      width="2048"
      height="1464"
      alt="Playback settings showing the Space shortcut, temporary 2× speed and Picture-in-Picture key."
    />
  )
  return (
    <MediaDialog
      title="Playback settings"
      trigger={(open) => (
        <button
          className="settings-preview"
          type="button"
          onClick={open}
          aria-haspopup="dialog"
          aria-label="Enlarge playback settings"
        >
          {image}
          <span>
            <Expand aria-hidden="true" className="size-5" />
          </span>
        </button>
      )}
    >
      {image}
    </MediaDialog>
  )
}
