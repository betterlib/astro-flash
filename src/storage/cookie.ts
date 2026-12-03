import type { AstroCookies } from 'astro'
import type { FlashMessage } from '../message'
import type { createSigner } from './signer'
import type { FlashStore } from './store'

export const flashCookieName = 'astro-flash'

// Browsers drop cookies over 4096 bytes counting name and value; leave room for attributes.
const maxCookieBytes = 4000

type CookieStoreOptions = {
  cookies: Pick<AstroCookies, 'get' | 'set' | 'delete'>
  signer: ReturnType<typeof createSigner>
  secure: boolean
}

/**
 * Keeps messages in one signed, `HttpOnly`, `SameSite=Lax` cookie.
 * A cookie whose signature does not verify, for example after the secret changed,
 * reads as empty and is overwritten on the next save.
 */
export const createCookieStore = ({ cookies, signer, secure }: CookieStoreOptions): FlashStore => ({
  load: async () => {
    const signed = cookies.get(flashCookieName)?.value
    if (!signed) return []
    const json = await signer.verify(signed)
    return json === undefined ? [] : (JSON.parse(json) as FlashMessage[])
  },
  save: async (messages) => {
    if (messages.length === 0) {
      cookies.delete(flashCookieName, { path: '/' })
      return
    }
    const value = await signer.sign(JSON.stringify(messages))
    const bytes = flashCookieName.length + 1 + value.length
    if (bytes > maxCookieBytes) {
      throw new Error(
        `astro-flash: ${messages.length} flash messages take ${bytes} bytes, over the ${maxCookieBytes}-byte cookie limit. Shorten the messages or their data, or use storage: 'session'.`,
      )
    }
    cookies.set(flashCookieName, value, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure,
      // Cookie values are URI-encoded by default; the signed value is already cookie-safe.
      encode: (text) => text,
    })
  },
})
