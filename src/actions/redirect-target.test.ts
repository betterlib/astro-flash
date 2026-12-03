import { describe, expect, it } from 'vitest'
import { actionRedirectTarget } from './redirect-target'

const url = new URL('https://example.com/profile?_action=save')
const post = (referer?: string) =>
  new Request(url, { method: 'POST', headers: referer ? { referer } : {} })

describe('actionRedirectTarget', () => {
  it('goes to the page the form posted to after success', () => {
    expect(
      actionRedirectTarget({
        request: post('https://example.com/form'),
        url,
        failed: false,
      }),
    ).toBe('/profile')
  })

  it('goes back to the same-origin form page, with its query, after failure', () => {
    expect(
      actionRedirectTarget({
        request: post('https://example.com/edit?tab=2'),
        url,
        failed: true,
      }),
    ).toBe('/edit?tab=2')
  })

  it.each([
    ['a cross-origin referer', 'https://evil.example/phish'],
    ['no referer', undefined],
    ['a malformed referer', 'not a url'],
  ])('falls back to the posted page after failure with %s', (_, referer) => {
    expect(
      actionRedirectTarget({
        request: post(referer),
        url,
        failed: true,
      }),
    ).toBe('/profile')
  })
})
