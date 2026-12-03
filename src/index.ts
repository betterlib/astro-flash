import type { AstroIntegration } from 'astro'
import { type DefaultFlashType, type FlashOptions, resolveOptions } from './options'
import { actionsModuleId, type RuntimeConfig, runtimeConfigModuleId } from './runtime-config'
import { isSessionConfigured } from './session-config'

export type { Flash } from './flash'
export type { FlashMessage } from './message'
export type { OldInput } from './old-input'
export type { DefaultFlashType, FlashActionsOptions, FlashOptions } from './options'

const resolvedId = (id: string) => `\0${id}`

/**
 * Adds `Astro.locals.flash`: messages queued in one request and shown on the next,
 * typically the page a form submission redirects to. Optionally also redirects after form
 * actions, refills forms after validation errors, and checks CSRF tokens.
 *
 * @example
 * ```ts
 * // astro.config.mjs
 * import flash from 'astro-flash'
 *
 * export default defineConfig({
 *   integrations: [flash({ types: ['success', 'error'] })],
 * })
 * ```
 * Then queue a message with `Astro.locals.flash.success('Saved')` and render it on the
 * next page with `<FlashMessages />` from `astro-flash/components`.
 *
 * @throws When the options are invalid, or `storage: 'session'` is set without
 * Astro sessions configured.
 */
const flash = <Type extends string = DefaultFlashType>(
  options: FlashOptions<Type> = {},
): AstroIntegration => {
  const resolved = resolveOptions(options)
  const runtimeConfig: { current?: Omit<RuntimeConfig, 'dev'> } = {}

  return {
    name: 'astro-flash',
    hooks: {
      'astro:config:setup': ({ addMiddleware, updateConfig, command }) => {
        addMiddleware({ entrypoint: 'astro-flash/middleware', order: 'pre' })
        updateConfig({
          vite: {
            plugins: [
              {
                name: 'astro-flash:virtual-modules',
                resolveId: (id: string) =>
                  id === runtimeConfigModuleId || id === actionsModuleId
                    ? resolvedId(id)
                    : undefined,
                async load(id: string) {
                  if (id === resolvedId(runtimeConfigModuleId)) {
                    if (!runtimeConfig.current) {
                      throw new Error('astro-flash: config was loaded before astro:config:done.')
                    }
                    return `export default ${JSON.stringify({ ...runtimeConfig.current, dev: command === 'dev' })}`
                  }
                  if (id === resolvedId(actionsModuleId)) {
                    // Only import astro:actions where Astro provides it. Astro 4 has no
                    // getActionContext export, so reading it from the namespace gives undefined.
                    const available = resolved.actions && (await this.resolve('astro:actions'))
                    return available
                      ? "import * as actions from 'astro:actions'\nexport const getActionContext = actions.getActionContext"
                      : 'export const getActionContext = undefined'
                  }
                  return undefined
                },
              },
            ],
          },
        })
      },
      'astro:config:done': ({ config, injectTypes }) => {
        const sessionConfigured = isSessionConfigured(config)
        if (resolved.storage === 'session' && !sessionConfigured) {
          throw new Error(
            "astro-flash: storage is 'session' but Astro sessions are not configured. Set a session driver (Astro 5.7 or later), or use storage: 'auto' or 'cookie'.",
          )
        }
        runtimeConfig.current = {
          ...resolved,
          storage: resolved.storage === 'cookie' || !sessionConfigured ? 'cookie' : 'session',
          fallbackToCookie: resolved.storage === 'auto',
          types: [...resolved.types],
        }
        const typeUnion = resolved.types.map((type) => JSON.stringify(type)).join(' | ')
        const locals = [
          `flash: import('astro-flash').Flash<${typeUnion}>`,
          ...(resolved.oldInput ? ["old: import('astro-flash').OldInput"] : []),
          ...(resolved.csrf ? ['csrfToken: string'] : []),
        ]
        injectTypes({
          filename: 'types.d.ts',
          content: `declare namespace App {\n  interface Locals {\n${locals.map((line) => `    ${line}\n`).join('')}  }\n}\n`,
        })
      },
    },
  }
}

export default flash
