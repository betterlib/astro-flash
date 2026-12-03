import config from 'virtual:astro-flash/config'
import type { APIContext, MiddlewareHandler } from 'astro'
import { createFlash } from './flash'
import { isPageView } from './page-view'
import { createCookieStore } from './storage/cookie'
import { createSessionStore } from './storage/session'
import { createSigner } from './storage/signer'

const signer = createSigner(config.secret)

// Astro 4 names the flag `_isPrerendered`; 5 and later name it `isPrerendered`.
const isPrerendered = (context: APIContext) =>
  context.isPrerendered ?? (context as { _isPrerendered?: boolean })._isPrerendered ?? false

const selectStore = (context: APIContext) => {
  const cookieStore = () =>
    createCookieStore({
      cookies: context.cookies,
      signer,
      secure: context.url.protocol === 'https:',
    })
  if (config.storage === 'cookie') return cookieStore()
  const session = context.session
  if (session) return createSessionStore(session)
  if (config.fallbackToCookie) return cookieStore()
  throw new Error(
    "astro-flash: storage is 'session' but this request has no context.session. Check the session driver, or use storage: 'auto' to fall back to the cookie.",
  )
}

const loadNothingOnPrerenderedPage = async () => {
  if (config.dev) {
    console.warn(
      '[astro-flash] Flash messages were read on a prerendered page, where they are always empty. Render the page on demand with `export const prerender = false`.',
    )
  }
  return []
}

export const onRequest: MiddlewareHandler = async (context, next) => {
  if (isPrerendered(context)) {
    context.locals.flash = createFlash(config.types, loadNothingOnPrerenderedPage).flash
    return next()
  }
  const store = selectStore(context)
  const { flash, settle } = createFlash(config.types, store.load)
  context.locals.flash = flash
  const response = await next()
  const messages = await settle(isPageView(context.request, response))
  if (messages) await store.save(messages)
  return response
}
