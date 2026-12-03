declare module 'virtual:astro-flash/config' {
  const config: import('./runtime-config').RuntimeConfig
  export default config
}

declare module 'virtual:astro-flash/actions' {
  /** `undefined` on Astro 4, which has no `getActionContext()`. */
  export const getActionContext: import('./actions/action-context').GetActionContext | undefined
}
