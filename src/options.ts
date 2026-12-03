import { reservedFlashMethodNames } from './flash'

export const defaultFlashTypes = ['success', 'error', 'info', 'warning'] as const

export type DefaultFlashType = (typeof defaultFlashTypes)[number]

/** Messages queued for form actions. */
export type FlashActionsOptions = {
  /**
   * Text queued as a `success` message when a form action succeeds: one text for every action,
   * or texts by action name. Actions without a text queue nothing.
   * @default undefined (none)
   */
  success?: string | Record<string, string>
  /**
   * Message queued as an `error` message when a form action fails, except for input validation
   * errors. `true` uses the `message` of the `ActionError`; a string uses that text instead.
   * @default true
   */
  error?: boolean | string
  /**
   * Text queued as an `error` message when a form action fails input validation. Pages usually
   * show field errors from `Astro.getActionResult()` instead.
   * @default undefined (none)
   */
  inputError?: string
}

/** Options for the `astro-flash` integration. */
export type FlashOptions<Type extends string = DefaultFlashType> = {
  /**
   * Where state is kept between requests.
   * - `'auto'` (default): `'session'` when Astro sessions are configured, otherwise `'cookie'`.
   *   A request without `context.session`, such as one in edge middleware, also uses `'cookie'`.
   * - `'session'`: one key of `Astro.session`. Fails at startup when sessions are not configured.
   * - `'cookie'`: one signed `HttpOnly` cookie, limited to about 4 KB.
   */
  storage?: 'auto' | 'session' | 'cookie'
  /**
   * Message types. Each one becomes a method of `Astro.locals.flash`.
   * @default ['success', 'error', 'info', 'warning']
   */
  types?: readonly Type[]
  /**
   * Key for signing the flash cookie. Without it, each build generates a random key,
   * so state still waiting in a browser is dropped after a redeploy.
   * Pass one that is the same across builds when several builds serve the same site.
   */
  secret?: string
  /**
   * How form actions are handled. On Astro 5 and later, astro-flash redirects after a form
   * action (Post/Redirect/Get), keeps the result for `Astro.getActionResult()` on the next page,
   * and queues the messages set here. `false` leaves form actions to Astro.
   */
  actions?: false | FlashActionsOptions
  /**
   * Keeps the submitted values of a form action that fails input validation, for
   * `Astro.locals.old(name)` on the next page. Fields whose name contains `password`,
   * files, `_csrf`, and the names in `except` are never kept.
   * @default false
   */
  oldInput?: boolean | { except?: readonly string[] }
  /**
   * Checks a per-visitor token on form submissions (`POST`, `PUT`, `PATCH`, `DELETE` with a
   * form, text or missing content type). Render the token with `<CsrfToken />`, or send it in
   * the `X-CSRF-Token` header. `exclude` lists paths to skip; end one with `*` to match a prefix.
   * @default false
   */
  csrf?: boolean | { exclude?: readonly string[] }
}

const identifier = /^[A-Za-z_$][\w$]*$/

const randomSecret = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Checks the options a user wrote in `astro.config` and fills in the defaults. */
export const resolveOptions = (options: FlashOptions<string>) => {
  const types = options.types ?? defaultFlashTypes
  if (types.length === 0) throw new Error('astro-flash: `types` needs at least one type.')
  for (const type of types) {
    if (!identifier.test(type)) {
      throw new Error(`astro-flash: type "${type}" must be a JavaScript identifier.`)
    }
    if ((reservedFlashMethodNames as readonly string[]).includes(type)) {
      throw new Error(`astro-flash: type "${type}" clashes with the flash.${type}() method.`)
    }
  }
  if (new Set(types).size !== types.length) {
    throw new Error('astro-flash: `types` has duplicates.')
  }
  if (options.secret === '') throw new Error('astro-flash: `secret` must not be empty.')

  const actions =
    options.actions === false
      ? false
      : {
          success: options.actions?.success,
          error: options.actions?.error ?? true,
          inputError: options.actions?.inputError,
        }
  if (actions) {
    const needsSuccess = actions.success !== undefined
    const needsError = actions.error !== false || actions.inputError !== undefined
    for (const [needed, type] of [
      [needsSuccess, 'success'],
      [needsError, 'error'],
    ] as const) {
      if (needed && !types.includes(type)) {
        throw new Error(
          `astro-flash: action messages need a "${type}" type. Add it to \`types\`, or turn the message off in \`actions\`.`,
        )
      }
    }
  }

  return {
    storage: options.storage ?? 'auto',
    types,
    secret: options.secret ?? randomSecret(),
    actions,
    oldInput: options.oldInput
      ? { except: options.oldInput === true ? [] : [...(options.oldInput.except ?? [])] }
      : false,
    csrf: options.csrf
      ? { exclude: options.csrf === true ? [] : [...(options.csrf.exclude ?? [])] }
      : false,
  } as const
}

export type ResolvedOptions = ReturnType<typeof resolveOptions>
