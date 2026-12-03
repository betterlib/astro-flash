import { describe, expect, it } from 'vitest'
import { createCsrfToken, csrfTokensMatch, needsCsrfCheck, submittedCsrfToken } from './csrf'

const request = (method: string, headers: Record<string, string> = {}, path = '/form') =>
  new Request(`https://example.com${path}`, { method, headers })

describe('needsCsrfCheck', () => {
  it.each([
    ['a form POST', request('POST', { 'content-type': 'application/x-www-form-urlencoded' })],
    ['a multipart PUT', request('PUT', { 'content-type': 'multipart/form-data; boundary=x' })],
    ['a text/plain PATCH', request('PATCH', { 'content-type': 'text/plain;charset=UTF-8' })],
    ['a DELETE without a content type', request('DELETE')],
  ])('checks %s', (_, req) => {
    expect(needsCsrfCheck(req, [])).toBe(true)
  })

  it.each([
    ['a GET', request('GET')],
    ['a JSON POST', request('POST', { 'content-type': 'application/json' })],
    ['an excluded path', request('POST', {}, '/webhooks/stripe')],
    ['an excluded prefix', request('POST', {}, '/api/hooks/github')],
  ])('skips %s', (_, req) => {
    expect(needsCsrfCheck(req, ['/webhooks/stripe', '/api/hooks/*'])).toBe(false)
  })

  it('matches an excluded path exactly unless it ends with *', () => {
    expect(needsCsrfCheck(request('POST', {}, '/webhooks/stripe/x'), ['/webhooks/stripe'])).toBe(
      true,
    )
  })
})

describe('submittedCsrfToken', () => {
  const formPost = (body: RequestInit['body'], headers: Record<string, string> = {}) =>
    new Request('https://example.com/', { method: 'POST', body, headers })

  it('reads the X-CSRF-Token header first', async () => {
    expect(await submittedCsrfToken(formPost('_csrf=field', { 'x-csrf-token': 'header' }))).toBe(
      'header',
    )
  })

  it('reads the _csrf field of a urlencoded form and leaves the body readable', async () => {
    const req = formPost(new URLSearchParams({ _csrf: 'field', name: 'Ada' }))

    expect(await submittedCsrfToken(req)).toBe('field')
    expect((await req.formData()).get('name')).toBe('Ada')
  })

  it('reads the _csrf field of a multipart form', async () => {
    const form = new FormData()
    form.append('_csrf', 'field')

    expect(await submittedCsrfToken(formPost(form))).toBe('field')
  })

  it('finds no token in a text/plain body or a malformed multipart body', async () => {
    expect(await submittedCsrfToken(formPost('_csrf=field'))).toBeUndefined()
    expect(
      await submittedCsrfToken(
        formPost('garbage', { 'content-type': 'multipart/form-data; boundary=x' }),
      ),
    ).toBeUndefined()
  })
})

describe('csrfTokensMatch', () => {
  it('accepts only an identical token', () => {
    expect(csrfTokensMatch('abcd', 'abcd')).toBe(true)
    expect(csrfTokensMatch('abcd', 'abce')).toBe(false)
    expect(csrfTokensMatch('abcd', 'abc')).toBe(false)
    expect(csrfTokensMatch('abcd', '')).toBe(false)
  })
})

describe('createCsrfToken', () => {
  it('creates distinct 256-bit hex tokens', () => {
    expect(createCsrfToken()).toMatch(/^[0-9a-f]{64}$/)
    expect(createCsrfToken()).not.toBe(createCsrfToken())
  })
})
