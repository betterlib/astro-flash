import type { FlashState } from '../state'

/** Where astro-flash keeps its state between requests. */
export type FlashStore = {
  load: () => Promise<FlashState>
  /** Writes the state, or clears the store when the state is empty. */
  save: (state: FlashState) => Promise<void>
}
