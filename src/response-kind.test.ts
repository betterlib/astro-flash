import { describe, expect, it } from 'vitest'
import { classifyResponse } from './response-kind'

const html = (status = 200) =>
  new Response('<p></p>', { status, headers: { 'content-type': 'text/html; charset=utf-8' } })

const get = (path = '/', headers: Record<string, string> = {}) =>
  new Request(`https://example.com${path}`, { headers })

describe('classifyResponse', () => {
  it.each([200, 400, 404, 500])(
    'counts a GET that returns an HTML page with status %i as a page view',
    (status) => {
      expect(classifyResponse(get(), html(status))).toBe('page-view')
    },
  )

  it.each([
    ['a Chrome link prefetch', get('/', { 'sec-purpose': 'prefetch' })],
    ['a speculation rules prerender', get('/', { 'sec-purpose': 'prefetch;prerender' })],
    ['a legacy prefetch', get('/', { purpose: 'prefetch' })],
    ['a Firefox prefetch', get('/', { 'x-moz': 'prefetch' })],
    ['a server island', get('/base/_server-islands/Cart')],
  ])('counts HTML from %s as background HTML', (_, request) => {
    expect(classifyResponse(request, html())).toBe('background-html')
  })

  it.each([
    ['a POST', new Request('https://example.com/', { method: 'POST' }), html()],
    ['a redirect', get(), new Response(null, { status: 303, headers: { location: '/' } })],
    ['JSON', get(), Response.json({})],
    [
      'a prefetched redirect',
      get('/', { 'sec-purpose': 'prefetch' }),
      new Response(null, { status: 302 }),
    ],
  ])('counts %s as other', (_, request, response) => {
    expect(classifyResponse(request, response)).toBe('other')
  })
})
