import { describe, expect, it } from 'vitest'
import { isPageView } from './page-view'

const html = (status = 200) =>
  new Response('<p></p>', { status, headers: { 'content-type': 'text/html; charset=utf-8' } })

const get = (path = '/', headers: Record<string, string> = {}) =>
  new Request(`https://example.com${path}`, { headers })

describe('isPageView', () => {
  it('counts a GET that returns an HTML page', () => {
    expect(isPageView(get(), html())).toBe(true)
  })

  it.each([
    ['a POST', new Request('https://example.com/', { method: 'POST' }), html()],
    ['a redirect', get(), new Response(null, { status: 303, headers: { location: '/' } })],
    ['an error page', get(), html(404)],
    ['JSON', get(), Response.json({})],
    ['a Chrome link prefetch', get('/', { 'sec-purpose': 'prefetch' }), html()],
    ['a speculation rules prerender', get('/', { 'sec-purpose': 'prefetch;prerender' }), html()],
    ['a legacy prefetch', get('/', { purpose: 'prefetch' }), html()],
    ['a Firefox prefetch', get('/', { 'x-moz': 'prefetch' }), html()],
    ['a server island', get('/base/_server-islands/Cart'), html()],
  ])('does not count %s', (_, request, response) => {
    expect(isPageView(request, response)).toBe(false)
  })
})
