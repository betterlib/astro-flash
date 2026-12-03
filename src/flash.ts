import type { FlashMessage } from './message'

export const reservedFlashMethodNames = ['add', 'now', 'peek', 'consume', 'keep'] as const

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
 * Builds `locals.flash` for one request. `loadStored` reads what earlier requests queued;
 * it runs at most once, and only when something needs the stored messages.
 *
 * `settle` tells the middleware what to write back, or `undefined` when nothing changed.
 * On a page view every stored message counts as shown, even if a component that reads
 * them has not run yet, because the response headers go out before the body streams.
 */
export const createFlash = <Type extends string>(
  types: readonly Type[],
  loadStored: () => Promise<FlashMessage<Type>[]>,
) => {
  const queued: FlashMessage<Type>[] = []
  const shownNow: FlashMessage<Type>[] = []
  const consumedIds = new Set<string>()
  const keepState = { kept: false }
  const stored = (() => {
    const memo: { promise?: Promise<FlashMessage<Type>[]> } = {}
    return () => {
      memo.promise ??= loadStored()
      return memo.promise
    }
  })()

  const message = (type: Type, text: string, data: unknown): FlashMessage<Type> =>
    data === undefined
      ? { id: crypto.randomUUID(), type, text }
      : { id: crypto.randomUUID(), type, text, data }

  const add = (type: Type, text: string, data?: unknown) => {
    queued.push(message(type, text, data))
  }

  const peek = async () => [...(await stored()), ...shownNow]

  const methods: FlashMethods<Type> = {
    add,
    now: (type, text, data) => {
      shownNow.push(message(type, text, data))
    },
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
  }
  const typeMethods = Object.fromEntries(
    types.map((type) => [type, (text: string, data?: unknown) => add(type, text, data)]),
  )
  const flash = { ...typeMethods, ...methods } as Flash<Type>

  const settle = async (isPageView: boolean) => {
    if (queued.length === 0 && consumedIds.size === 0 && !isPageView) return undefined
    const previous = await stored()
    const remaining = keepState.kept
      ? previous
      : previous.filter(({ id }) => !isPageView && !consumedIds.has(id))
    if (queued.length === 0 && remaining.length === previous.length) return undefined
    return [...remaining, ...queued]
  }

  return { flash, settle }
}
