import type { AstroIntegration } from 'astro'
import { type DefaultFlashType, type FlashOptions, resolveOptions } from './options'
import { type RuntimeConfig, runtimeConfigModuleId } from './runtime-config'
import { isSessionConfigured } from './session-config'

export type { Flash } from './flash'
export type { FlashMessage } from './message'
export type { DefaultFlashType, FlashOptions } from './options'

const resolvedRuntimeConfigModuleId = `\0${runtimeConfigModuleId}`

/**
 * Adds `Astro.locals.flash`: messages queued in one request and shown on the next,
 * typically the page a form submission redirects to.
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
                name: 'astro-flash:config',
                resolveId: (id: string) =>
                  id === runtimeConfigModuleId ? resolvedRuntimeConfigModuleId : undefined,
                load: (id: string) => {
                  if (id !== resolvedRuntimeConfigModuleId) return undefined
                  if (!runtimeConfig.current) {
                    throw new Error('astro-flash: config was loaded before astro:config:done.')
                  }
                  return `export default ${JSON.stringify({ ...runtimeConfig.current, dev: command === 'dev' })}`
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
          storage: resolved.storage === 'cookie' || !sessionConfigured ? 'cookie' : 'session',
          fallbackToCookie: resolved.storage === 'auto',
          types: [...resolved.types],
          secret: resolved.secret,
        }
        const typeUnion = resolved.types.map((type) => JSON.stringify(type)).join(' | ')
        injectTypes({
          filename: 'types.d.ts',
          content: `declare namespace App {\n  interface Locals {\n    flash: import('astro-flash').Flash<${typeUnion}>\n  }\n}\n`,
        })
      },
    },
  }
}

export default flash
