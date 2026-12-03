const isPrefetch = (headers: Headers) =>
  headers.get('sec-purpose')?.includes('prefetch') ||
  headers.get('purpose') === 'prefetch' ||
  headers.get('x-moz') === 'prefetch'

/**
 * Whether a response shows a page to the user, so the flash messages it read count as shown.
 * Prefetches and server island fragments are not page views: they would otherwise take the
 * messages before the page the user opens. Safari's fetch-based prefetch sends no marker
 * header and cannot be told apart.
 */
export const isPageView = (request: Request, response: Response) =>
  request.method === 'GET' &&
  response.status >= 200 &&
  response.status < 300 &&
  (response.headers.get('content-type')?.startsWith('text/html') ?? false) &&
  !isPrefetch(request.headers) &&
  !new URL(request.url).pathname.includes('/_server-islands/')
