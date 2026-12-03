import type { APIContext } from 'astro'
import type { ActionResultLike } from './result-message'

/**
 * The parts of `getActionContext()` from `astro:actions` (Astro 5 and later) this package uses.
 * Typed here because Astro 4 has no such export to import the type from.
 */
export type GetActionContext = (context: APIContext) => {
  action?: {
    calledFrom: 'rpc' | 'form'
    name: string
    handler: () => Promise<ActionResultLike>
  }
  // biome-ignore lint/suspicious/noExplicitAny: Astro types the serialized result loosely.
  setActionResult: (name: string, result: any) => void
  serializeActionResult: (result: ActionResultLike) => unknown
}
