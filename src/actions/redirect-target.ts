/**
 * Where to send the browser after a form action, as Astro 4 did before Astro 5 left it to
 * middleware: back to the form page on failure, to the page the form posted to on success.
 * The `Referer` is only trusted on the same origin, so a forged one cannot redirect off-site.
 */
export const actionRedirectTarget = ({
  request,
  url,
  failed,
}: {
  request: Request
  /** The URL the form posted to; its query, which names the action, is left out. */
  url: URL
  failed: boolean
}) => {
  if (!failed) return url.pathname
  const referer = URL.parse(request.headers.get('referer') ?? '')
  return referer?.origin === url.origin ? `${referer.pathname}${referer.search}` : url.pathname
}
