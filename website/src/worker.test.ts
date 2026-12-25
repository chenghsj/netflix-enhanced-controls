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

test('serves parts of a video so that browsers can seek', async () => {
  const get = (headers: Record<string, string> = {}, method = 'GET') =>
    worker.fetch(new Request('https://example.com/video/clip.mp4', { headers, method }), {
      ASSETS: {
        fetch: async () =>
          new Response(method === 'HEAD' ? null : '0123456789', {
            headers: { 'Content-Type': 'video/mp4', ETag: '"clip"' },
          }),
      },
    })
  for (const [range, body, contentRange] of [
    ['bytes=0-1', '01', 'bytes 0-1/10'],
    ['bytes=7-', '789', 'bytes 7-9/10'],
    ['bytes=-4', '6789', 'bytes 6-9/10'],
    ['bytes=8-99', '89', 'bytes 8-9/10'],
  ]) {
    const part = await get({ Range: range })
    expect(part.status).toBe(206)
    expect(await part.text()).toBe(body)
    expect(part.headers.get('content-range')).toBe(contentRange)
    expect(part.headers.get('content-type')).toBe('video/mp4')
  }
  const beyond = await get({ Range: 'bytes=10-' })
  expect(beyond.status).toBe(416)
  expect(beyond.headers.get('content-range')).toBe('bytes */10')
  for (const whole of [
    await get(),
    await get({ Range: 'bytes=0-1,4-5' }),
    await get({ Range: 'bytes=0-1', 'If-Range': '"older"' }),
  ]) {
    expect(whole.status).toBe(200)
    expect(whole.headers.get('accept-ranges')).toBe('bytes')
    expect(await whole.text()).toBe('0123456789')
  }
  expect((await get({ Range: 'bytes=0-1' }, 'HEAD')).status).toBe(200)
})
