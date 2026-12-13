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

type Env = { ASSETS: { fetch(request: Request): Promise<Response> } }

export default {
  async fetch(request: Request, env: Env) {
    const asset = await env.ASSETS.fetch(request)
    if (!asset.headers.get('Content-Type')?.startsWith('text/html')) return asset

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
