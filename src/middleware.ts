import { getActionContext } from 'virtual:astro-flash/actions'
import config from 'virtual:astro-flash/config'
import type { APIContext, MiddlewareHandler } from 'astro'
import type { GetActionContext } from './actions/action-context'
import { actionRedirectTarget } from './actions/redirect-target'
import { actionResultMessage, isInputErrorLike } from './actions/result-message'
import { createCsrfToken, csrfTokensMatch, needsCsrfCheck, submittedCsrfToken } from './csrf'
import { createFlash } from './flash'
import { createOldInput, pickOldInput } from './old-input'
import { classifyResponse } from './response-kind'
import type { FlashState } from './state'
import { CookieTooLargeError, createCookieStore } from './storage/cookie'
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

const warnOnPrerenderedPage = (what: string) => {
  if (config.dev) {
    console.warn(
      `[astro-flash] ${what} was read on a prerendered page, where it is always empty. Render the page on demand with \`export const prerender = false\`.`,
    )
  }
}

const setPrerenderedLocals = (locals: App.Locals) => {
  locals.flash = createFlash({
    types: config.types,
    readStored: () => {
      warnOnPrerenderedPage('Flash messages were')
      return []
    },
    manualActionMessages: getActionContext ? false : config.actions,
  }).flash
  if (config.oldInput) locals.old = createOldInput({})
  if (config.csrf) {
    Object.defineProperty(locals, 'csrfToken', {
      get: () => {
        warnOnPrerenderedPage('The CSRF token')
        return ''
      },
    })
  }
}

type ActionContext = ReturnType<GetActionContext>

/**
 * Runs an action submitted from a form and answers with a 303 redirect (Post/Redirect/Get).
 * Returns what the next request needs: the serialized result and, after a validation
 * error, the submitted values.
 */
const runFormAction = async (
  context: APIContext,
  action: NonNullable<ActionContext['action']>,
  serializeActionResult: ActionContext['serializeActionResult'],
) => {
  // Read before the handler, which consumes the body.
  const form = config.oldInput
    ? await context.request
        .clone()
        .formData()
        .catch(() => undefined)
    : undefined
  const result = await action.handler()
  const message = config.actions && actionResultMessage(config.actions, result, action.name)
  if (message) context.locals.flash.add(message.type, message.text)
  const inputFailed = result.error !== undefined && isInputErrorLike(result.error)
  return {
    response: context.redirect(
      actionRedirectTarget({
        request: context.request,
        url: context.url,
        failed: result.error !== undefined,
      }),
      303,
    ),
    action: { name: action.name, result: serializeActionResult(result) },
    oldInput:
      inputFailed && form && config.oldInput
        ? pickOldInput(form, config.oldInput.except)
        : undefined,
  }
}

export const onRequest: MiddlewareHandler = async (context, next) => {
  if (isPrerendered(context)) {
    setPrerenderedLocals(context.locals)
    return next()
  }
  const store = selectStore(context)
  const stored = await store.load()

  if (config.csrf && needsCsrfCheck(context.request, config.csrf.exclude)) {
    const submitted = await submittedCsrfToken(context.request)
    if (!stored.csrfToken || !submitted || !csrfTokensMatch(stored.csrfToken, submitted)) {
      return new Response('Invalid or missing CSRF token', { status: 403 })
    }
  }
  const csrfToken = config.csrf ? (stored.csrfToken ?? createCsrfToken()) : undefined

  const { flash, remaining, isKept } = createFlash({
    types: config.types,
    readStored: () => stored.messages,
    manualActionMessages: getActionContext ? false : config.actions,
  })
  context.locals.flash = flash
  if (config.oldInput) context.locals.old = createOldInput(stored.oldInput ?? {})
  if (csrfToken !== undefined) context.locals.csrfToken = csrfToken

  const actionContext = config.actions && getActionContext ? getActionContext(context) : undefined
  if (actionContext && stored.action) {
    actionContext.setActionResult(stored.action.name, stored.action.result)
  }

  const formAction =
    actionContext?.action?.calledFrom === 'form'
      ? await runFormAction(context, actionContext.action, actionContext.serializeActionResult)
      : undefined

  const response = formAction?.response ?? (await next())

  const responseKind = classifyResponse(context.request, response)
  const shownAndDropped = responseKind === 'page-view' && !isKept()
  const nextState: FlashState = {
    messages: remaining(stored.messages, responseKind),
    action: formAction ? formAction.action : shownAndDropped ? undefined : stored.action,
    oldInput: formAction ? formAction.oldInput : shownAndDropped ? undefined : stored.oldInput,
    csrfToken,
  }
  // Both objects list their keys in the same order, so equal JSON means nothing changed.
  if (JSON.stringify(nextState) === JSON.stringify(stored)) return response
  try {
    await store.save(nextState)
  } catch (error) {
    if (!(error instanceof CookieTooLargeError) || !nextState.oldInput) throw error
    console.warn('[astro-flash] Dropped the old input: it does not fit in the flash cookie.')
    await store.save({ ...nextState, oldInput: undefined })
  }
  return response
}
