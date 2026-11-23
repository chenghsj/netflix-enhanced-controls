export class CaptionDownloadError extends Error {
  diagnostic?: string
  readonly code: 'download' | 'permission' | 'timeout'
  constructor(code: CaptionDownloadError['code']) {
    super(code)
    this.code = code
  }
}

export function fetchCaption(url: string, watchId: string, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { window.clearTimeout(timer); signal.removeEventListener('abort', abort) }
    const abort = () => { cleanup(); reject(new CaptionDownloadError('download')) }
    const timer = window.setTimeout(() => { cleanup(); reject(new CaptionDownloadError('timeout')) }, 12_000)
    if (signal.aborted) { abort(); return }
    signal.addEventListener('abort', abort, { once: true })
    Promise.resolve(chrome.runtime.sendMessage({ type: 'FETCH_NETFLIX_CAPTION', url, watchId }))
      .then(response => {
        cleanup()
        if (response?.error || typeof response?.text !== 'string') {
          const failure = new CaptionDownloadError(response?.code === 'CAPTION_PERMISSION_REQUIRED' ? 'permission' : response?.code === 'CAPTION_TIMEOUT' ? 'timeout' : 'download')
          if (typeof response?.code === 'string' && /^(CAPTION_[A-Z0-9_]+|VIDEO_CHANGED)$/.test(response.code)) failure.diagnostic = response.code
          reject(failure)
        }
        else resolve(response.text)
      }, () => { cleanup(); reject(new CaptionDownloadError('download')) })
  })
}
