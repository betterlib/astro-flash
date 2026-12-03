const isPrefetch = (headers: Headers) =>
  headers.get('sec-purpose')?.includes('prefetch') ||
  headers.get('purpose') === 'prefetch' ||
  headers.get('x-moz') === 'prefetch'

/**
 * How a response relates to what the user sees, which decides what happens to stored messages:
 * - `'page-view'`: a `GET` that returns an HTML page. Its messages count as shown. Error
 *   statuses count too: Astro answers 400 when it renders the result of a failed form action.
 * - `'background-html'`: HTML the user does not see yet, from a prefetch or a server island.
 *   Rendering it must not use up messages, even if `<FlashMessages />` read them.
 * - `'other'`: redirects, errors, JSON and the like. Only messages read with `consume()` go.
 *
 * Safari's fetch-based prefetch sends no marker header, so it counts as a page view.
 */
export const classifyResponse = (request: Request, response: Response) => {
  const isHtml =
    request.method === 'GET' &&
    (response.status < 300 || response.status >= 400) &&
    (response.headers.get('content-type')?.startsWith('text/html') ?? false)
  if (!isHtml) return 'other'
  const isServerIsland = new URL(request.url).pathname.includes('/_server-islands/')
  return isPrefetch(request.headers) || isServerIsland ? 'background-html' : 'page-view'
}

export type ResponseKind = ReturnType<typeof classifyResponse>
