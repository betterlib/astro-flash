import { reservedFlashMethodNames } from './flash'

export const defaultFlashTypes = ['success', 'error', 'info', 'warning'] as const

export type DefaultFlashType = (typeof defaultFlashTypes)[number]

/** Options for the `astro-flash` integration. */
export type FlashOptions<Type extends string = DefaultFlashType> = {
  /**
   * Where messages are kept between requests.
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
   * so messages still waiting in a browser are dropped after a redeploy.
   * Pass one that is the same across builds when several builds serve the same site.
   */
  secret?: string
}

const identifier = /^[A-Za-z_$][\w$]*$/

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
  return {
    storage: options.storage ?? 'auto',
    types,
    secret: options.secret ?? randomSecret(),
  }
}

const randomSecret = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
