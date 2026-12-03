/** What the integration hands to the middleware through `virtual:astro-flash/config`. */
export type RuntimeConfig = {
  storage: 'session' | 'cookie'
  /** Use the cookie when a request has no `context.session`. Only `storage: 'auto'` does. */
  fallbackToCookie: boolean
  types: string[]
  secret: string
  dev: boolean
}

export const runtimeConfigModuleId = 'virtual:astro-flash/config'
