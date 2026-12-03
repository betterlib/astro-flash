/** A flash message as `<FlashMessages />`, `peek()` and `consume()` return it. */
export type FlashMessage<Type extends string = string> = {
  /** Random per message. Use it as a key when rendering a list. */
  id: string
  type: Type
  text: string
  /** Extra JSON-serializable values passed to `flash.add()` or a type method. */
  data?: unknown
}
