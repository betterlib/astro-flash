import type { FlashMessage } from '../message'

/** Where flash messages live between requests. */
export type FlashStore = {
  load: () => Promise<FlashMessage[]>
  /** Writes the messages, or clears the store when the list is empty. */
  save: (messages: FlashMessage[]) => Promise<void>
}
