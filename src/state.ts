import type { FlashMessage } from './message'

/** The result of a form action, kept so the page after the redirect can read it. */
export type StoredActionResult = {
  name: string
  /** As `serializeActionResult()` from `getActionContext()` returns it. */
  result: unknown
}

/** Everything astro-flash keeps for a visitor between requests. */
export type FlashState = {
  messages: FlashMessage[]
  action?: StoredActionResult
  /** Form values from a submission that failed validation, by field name. */
  oldInput?: Record<string, string[]>
  csrfToken?: string
}

export const emptyFlashState = (): FlashState => ({ messages: [] })

export const isEmptyFlashState = (state: FlashState) =>
  state.messages.length === 0 &&
  state.action === undefined &&
  state.oldInput === undefined &&
  state.csrfToken === undefined
