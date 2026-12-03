/**
 * Tells from the final Astro config whether `context.session` will exist on server routes.
 *
 * Decided at build time because Astro 5.7 and later log a warning whenever `context.session`
 * is read without session storage configured. Adapters that provide a default driver
 * set `session.driver` in `astro:config:setup`, so it is visible by `astro:config:done`.
 * Astro 5.0 to 5.6 also need `experimental.session`, and Astro 4 has no sessions at all.
 */
export const isSessionConfigured = (config: { session?: unknown; experimental?: object }) => {
  const session = (config.session || undefined) as { driver?: unknown } | undefined
  if (!session?.driver) return false
  const experimental = config.experimental as { session?: boolean } | undefined
  return experimental?.session !== false
}
