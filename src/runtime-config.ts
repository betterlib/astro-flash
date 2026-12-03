import type { ResolvedOptions } from './options'

/** What the integration hands to the middleware through `virtual:astro-flash/config`. */
export type RuntimeConfig = Omit<ResolvedOptions, 'storage' | 'types'> & {
  storage: 'session' | 'cookie'
  /** Use the cookie when a request has no `context.session`. Only `storage: 'auto'` does. */
  fallbackToCookie: boolean
  types: string[]
  dev: boolean
}

export type ActionsConfig = RuntimeConfig['actions']

export const runtimeConfigModuleId = 'virtual:astro-flash/config'
export const actionsModuleId = 'virtual:astro-flash/actions'
