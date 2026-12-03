import { type ActionResultLike, actionResultMessage } from './actions/result-message'
import type { FlashMessage } from './message'
import type { ResponseKind } from './response-kind'
import type { ActionsConfig } from './runtime-config'

export const reservedFlashMethodNames = [
  'add',
  'now',
  'peek',
  'consume',
  'keep',
  'fromActionResult',
] as const

type FlashMethods<Type extends string> = {
  /** Queues a message for the next request. */
  add: (type: Type, text: string, data?: unknown) => void
  /** Shows a message in this request only, for a page that renders without redirecting. */
  now: (type: Type, text: string, data?: unknown) => void
  /** Returns the messages for this request without marking them as read. */
  peek: () => Promise<FlashMessage<Type>[]>
  /**
   * Returns the messages for this request and marks them as read.
   * `<FlashMessages />` calls this; an endpoint that hands messages to client code should too.
   */
  consume: () => Promise<FlashMessage<Type>[]>
  /**
   * Keeps this request's messages for one more request.
   * Call it from middleware, an action or page frontmatter: a page has sent its headers
   * by the time a layout or child component runs.
   */
  keep: () => void
  /**
   * Shows the message the `actions` option sets for an action result, in this request.
   * For pages that render the result of a form action themselves, which happens on Astro 4.
   * Does nothing where astro-flash already queued the message before redirecting (Astro 5 and
   * later), so a page can call it on every version. Pass the action name when
   * `actions.success` lists texts by name.
   *
   * @example
   * ```astro
   * ---
   * import { actions } from 'astro:actions'
   * const result = Astro.getActionResult(actions.updateProfile)
   * if (result) Astro.locals.flash.fromActionResult(result, 'updateProfile')
   * ---
   * ```
   */
  fromActionResult: (result: ActionResultLike, actionName?: string) => void
}

/**
 * `Astro.locals.flash`. Besides the methods below, it has one method per configured type,
 * such as `flash.success(text, data?)`, that queues a message for the next request.
 *
 * @example
 * ```ts
 * // In an action handler
 * ctx.locals.flash.success('Saved')
 * ```
 */
export type Flash<Type extends string = string> = FlashMethods<Type> & {
  [Name in Type]: (text: string, data?: unknown) => void
}

/**
 * Builds `locals.flash` for one request from the messages earlier requests left.
 *
 * `remaining` tells the middleware which messages to keep for later; see `classifyResponse`.
 * On a page view every
 * stored message counts as shown, even if a component that reads them has not run yet,
 * because the response headers go out before the body streams.
 */
export const createFlash = <Type extends string>({
  types,
  readStored,
  manualActionMessages,
}: {
  types: readonly Type[]
  /** Called whenever the stored messages are read; on prerendered pages it warns. */
  readStored: () => FlashMessage<Type>[]
  /** The `actions` option for `fromActionResult()`, or `false` where the middleware handles actions. */
  manualActionMessages: ActionsConfig
}) => {
  const queued: FlashMessage<Type>[] = []
  const shownNow: FlashMessage<Type>[] = []
  const consumedIds = new Set<string>()
  const keepState = { kept: false }

  const message = (type: Type, text: string, data: unknown): FlashMessage<Type> =>
    data === undefined
      ? { id: crypto.randomUUID(), type, text }
      : { id: crypto.randomUUID(), type, text, data }

  const add = (type: Type, text: string, data?: unknown) => {
    queued.push(message(type, text, data))
  }
  const now = (type: Type, text: string, data?: unknown) => {
    shownNow.push(message(type, text, data))
  }
  const peek = async () => [...readStored(), ...shownNow]

  const methods: FlashMethods<Type> = {
    add,
    now,
    peek,
    consume: async () => {
      const messages = await peek()
      for (const { id } of messages) consumedIds.add(id)
      shownNow.length = 0
      return messages
    },
    keep: () => {
      keepState.kept = true
    },
    fromActionResult: (result, actionName) => {
      if (!manualActionMessages) return
      const resultMessage = actionResultMessage(manualActionMessages, result, actionName)
      // The options check that these types exist whenever the message is configured.
      if (resultMessage) now(resultMessage.type as Type, resultMessage.text)
    },
  }
  const typeMethods = Object.fromEntries(
    types.map((type) => [type, (text: string, data?: unknown) => add(type, text, data)]),
  )
  const flash = { ...typeMethods, ...methods } as Flash<Type>

  const remaining = (stored: FlashMessage<Type>[], responseKind: ResponseKind) => {
    const kept = (() => {
      if (keepState.kept) return stored
      switch (responseKind) {
        case 'page-view':
          return []
        case 'background-html':
          return stored
        case 'other':
          return stored.filter(({ id }) => !consumedIds.has(id))
      }
    })()
    return [...kept, ...queued]
  }

  return { flash, remaining, isKept: () => keepState.kept }
}
