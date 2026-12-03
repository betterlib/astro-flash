import type { APIContext } from 'astro'
import { emptyFlashState, type FlashState, isEmptyFlashState } from '../state'
import type { FlashStore } from './store'

export const flashSessionKey = 'astro-flash'

/** Keeps the state under one key of `Astro.session`. */
export const createSessionStore = (session: NonNullable<APIContext['session']>): FlashStore => ({
  load: async () =>
    ((await session.get(flashSessionKey)) as FlashState | undefined) ?? emptyFlashState(),
  save: async (state) => {
    if (isEmptyFlashState(state)) session.delete(flashSessionKey)
    else session.set(flashSessionKey, state)
  },
})
