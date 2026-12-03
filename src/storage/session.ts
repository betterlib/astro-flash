import type { APIContext } from 'astro'
import type { FlashMessage } from '../message'
import type { FlashStore } from './store'

export const flashSessionKey = 'astro-flash'

/** Keeps messages under one key of `Astro.session`. */
export const createSessionStore = (session: NonNullable<APIContext['session']>): FlashStore => ({
  load: async () => ((await session.get(flashSessionKey)) as FlashMessage[] | undefined) ?? [],
  save: async (messages) => {
    if (messages.length === 0) session.delete(flashSessionKey)
    else session.set(flashSessionKey, messages)
  },
})
