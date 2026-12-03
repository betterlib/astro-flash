import type { ActionsConfig } from '../runtime-config'

/** The parts of an Astro `SafeResult` this module reads; it holds across Astro 4 to 7. */
export type ActionResultLike = {
  error?: { message: string; type?: string } | undefined
}

export const isInputErrorLike = (error: NonNullable<ActionResultLike['error']>) =>
  error.type === 'AstroActionInputError'

/**
 * The flash message the `actions` option sets for an action result, or `undefined` for none.
 * An `ActionError` created without a message queues nothing under `error: true`.
 */
export const actionResultMessage = (
  config: Exclude<ActionsConfig, false>,
  result: ActionResultLike,
  actionName: string | undefined,
) => {
  const { error } = result
  const text = (() => {
    if (!error) {
      if (typeof config.success === 'string') return config.success
      return actionName !== undefined && config.success && Object.hasOwn(config.success, actionName)
        ? config.success[actionName]
        : undefined
    }
    if (isInputErrorLike(error)) return config.inputError
    if (config.error === false) return undefined
    return config.error === true ? error.message || undefined : config.error
  })()
  return text === undefined
    ? undefined
    : { type: error ? ('error' as const) : ('success' as const), text }
}
