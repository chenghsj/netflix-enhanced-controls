// Cloudflare copies the response nonce onto its injected challenge scripts.
// The automatic analytics beacon posts to the same origin under /cdn-cgi/rum.
export function securityHeaders(nonce?: string) {
  const scripts = [
    "'self'",
    'https://static.cloudflareinsights.com/beacon.min.js',
    'https://static.cloudflareinsights.com/beacon.min.js/',
  ]
  if (nonce) scripts.push(`'nonce-${nonce}'`)
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
      "default-src 'self'",
      `script-src ${scripts.join(' ')}`,
      "connect-src 'self'",
      "style-src 'self'",
      "img-src 'self' data:",
      "font-src 'self'",
      "media-src 'self'",
      "frame-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].join('; '),
  }
}

/** Static assets ignore Range requests, but browsers need them to seek and Safari to play at all. */
async function videoRange(request: Request, asset: Response) {
  const headers = new Headers(asset.headers)
  headers.set('Accept-Ranges', 'bytes')
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') ?? '') ?? []
  const condition = request.headers.get('If-Range')
  if (
    request.method !== 'GET' ||
    (!first && !last) ||
    (condition && condition !== asset.headers.get('ETag'))
  ) {
    return new Response(asset.body, { status: asset.status, headers })
  }

  const body = await asset.arrayBuffer()
  const size = body.byteLength
  const start = first ? Number(first) : Math.max(0, size - Number(last))
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1
  headers.delete('Content-Length')
  if (start > end) {
    headers.set('Content-Range', `bytes */${size}`)
    return new Response(null, { status: 416, headers })
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
  return new Response(body.slice(start, end + 1), { status: 206, headers })
}

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

export default {
  async fetch(request: Request, env: Env) {
    const asset = await env.ASSETS.fetch(request)
    const type = asset.headers.get('Content-Type')
    if (asset.status === 200 && type?.startsWith('video/')) return videoRange(request, asset)
    if (!type?.startsWith('text/html')) return asset

    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
    const response = new Response(asset.body, asset)
    for (const [key, value] of Object.entries(securityHeaders(nonce))) {
      response.headers.set(key, value)
    }
    // Keep the static asset cache, but never reuse a nonce-bearing response.
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.delete('ETag')
    return response
  },
}
