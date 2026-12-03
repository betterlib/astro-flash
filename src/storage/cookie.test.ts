import type { AstroCookieSetOptions } from 'astro'
import { describe, expect, it } from 'vitest'
import type { FlashState } from '../state'
import { CookieTooLargeError, createCookieStore, flashCookieName } from './cookie'
import { createSigner } from './signer'

const signer = createSigner('test-secret')
const state: FlashState = {
  messages: [{ id: '1', type: 'success', text: 'Saved' }],
  csrfToken: 'token',
}

// AstroCookies is not exported, so this stands in for the request's cookies and records writes.
const fakeCookies = (requestValue?: string) => {
  const writes: { value: string | undefined; options?: AstroCookieSetOptions }[] = []
  const cookies = {
    get: (name: string) =>
      name === flashCookieName && requestValue !== undefined ? { value: requestValue } : undefined,
    set: (_: string, value: string, options?: AstroCookieSetOptions) => {
      writes.push({ value, options })
    },
    delete: () => {
      writes.push({ value: undefined })
    },
  } as unknown as Parameters<typeof createCookieStore>[0]['cookies']
  return { cookies, writes }
}

describe('createCookieStore', () => {
  it('reads back what an earlier response saved', async () => {
    const first = fakeCookies()
    await createCookieStore({ cookies: first.cookies, signer, secure: true }).save(state)

    const next = fakeCookies(first.writes[0]?.value)

    expect(await createCookieStore({ cookies: next.cookies, signer, secure: true }).load()).toEqual(
      state,
    )
  })

  it('writes an HttpOnly, SameSite=Lax cookie for the whole site without re-encoding it', async () => {
    const { cookies, writes } = fakeCookies()
    await createCookieStore({ cookies, signer, secure: false }).save(state)

    expect(writes[0]?.options).toMatchObject({
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
    })
    expect(writes[0]?.options?.encode?.('a.b_c')).toBe('a.b_c')
  })

  it('reads a tampered cookie as empty', async () => {
    const { cookies } = fakeCookies('eyJhIjoxfQ.bad')

    expect(await createCookieStore({ cookies, signer, secure: true }).load()).toEqual({
      messages: [],
    })
  })

  it('reads a missing cookie as empty', async () => {
    const { cookies } = fakeCookies()

    expect(await createCookieStore({ cookies, signer, secure: true }).load()).toEqual({
      messages: [],
    })
  })

  it('deletes the cookie when the state is empty', async () => {
    const { cookies, writes } = fakeCookies('old')
    await createCookieStore({ cookies, signer, secure: true }).save({ messages: [] })

    expect(writes).toEqual([{ value: undefined }])
  })

  it('refuses to write a cookie over the size browsers accept', async () => {
    const { cookies, writes } = fakeCookies()
    const large: FlashState = { messages: [{ id: '1', type: 'info', text: 'x'.repeat(3000) }] }

    await expect(createCookieStore({ cookies, signer, secure: true }).save(large)).rejects.toThrow(
      CookieTooLargeError,
    )
    expect(writes).toEqual([])
  })
})
