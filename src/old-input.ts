/**
 * The values of a submitted form worth refilling: text values only, without fields whose name
 * contains `password`, the CSRF token, or names in `except`.
 */
export const pickOldInput = (form: FormData, except: readonly string[]) => {
  const picked: Record<string, string[]> = {}
  for (const [name, value] of form) {
    if (typeof value !== 'string') continue
    if (/password/i.test(name) || name === '_csrf' || except.includes(name)) continue
    picked[name] = [...(picked[name] ?? []), value]
  }
  return picked
}

/** `Astro.locals.old`: reads a value kept from the last failed submission. */
export type OldInput = {
  /**
   * The first submitted value of a field, or `fallback` when there is none.
   *
   * @example
   * ```astro
   * <input name="email" value={Astro.locals.old('email', user.email)} />
   * ```
   */
  (name: string, fallback?: string): string | undefined
  /** Every submitted value of a field, for checkboxes and multi-selects. */
  all: (name: string) => string[]
}

export const createOldInput = (values: Record<string, string[]>): OldInput => {
  const has = (name: string) => Object.hasOwn(values, name)
  return Object.assign(
    (name: string, fallback?: string) => (has(name) ? values[name]?.[0] : fallback),
    { all: (name: string) => (has(name) ? [...(values[name] ?? [])] : []) },
  )
}
