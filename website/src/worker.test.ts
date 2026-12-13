import { expect, test, vi } from 'vitest'
import worker, { securityHeaders } from './worker'

const request = new Request('https://example.com/')

test('each HTML response gives Cloudflare a fresh nonce while preserving the page and status', async () => {
  const env = {
    ASSETS: {
      fetch: vi.fn(async () => new Response('<h1>Missing</h1>', {
        status: 404,
        headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"static"' },
      })),
    },
  }
  const first = await worker.fetch(request, env)
  const second = await worker.fetch(request, env)
  expect(env.ASSETS.fetch).toHaveBeenCalledWith(request)
  expect(first.status).toBe(404)
  expect(await first.text()).toBe('<h1>Missing</h1>')
  expect(first.headers.get('cache-control')).toContain('no-store')
  expect(first.headers.has('etag')).toBe(false)
  const policy = first.headers.get('content-security-policy')
  expect(policy).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/]{24}'/)
  expect(policy).not.toEqual(second.headers.get('content-security-policy'))
  expect(policy).toContain('https://static.cloudflareinsights.com/beacon.min.js/')
  expect(policy).toContain("connect-src 'self'")
  expect(policy).not.toContain('unsafe-inline')
  expect(securityHeaders()['Content-Security-Policy']).not.toContain('nonce-')
})

test('passes redirects and non-HTML responses through unchanged', async () => {
  for (const asset of [
    Response.redirect('https://example.com/keyboard-shortcuts/', 301),
    new Response('data', { status: 206, headers: { 'Content-Type': 'video/mp4' } }),
  ]) {
    const result = await worker.fetch(request, { ASSETS: { fetch: async () => asset } })
    expect(result).toBe(asset)
  }
})
