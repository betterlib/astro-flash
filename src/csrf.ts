export const csrfFieldName = '_csrf'
export const csrfHeaderName = 'x-csrf-token'

const checkedMethods = ['POST', 'PUT', 'PATCH', 'DELETE']

// Content types a cross-site page can send without a CORS preflight. A missing content type
// counts too: fetch() with a Blob body that has no type sends none.
const simpleContentTypes = [
  'application/x-www-form-urlencoded',
  'multipart/form-data',
  'text/plain',
]

const isExcluded = (pathname: string, exclude: readonly string[]) =>
  exclude.some((pattern) =>
    pattern.endsWith('*') ? pathname.startsWith(pattern.slice(0, -1)) : pathname === pattern,
  )

/** Whether a request has to carry the CSRF token. JSON requests are protected by CORS preflight. */
export const needsCsrfCheck = (request: Request, exclude: readonly string[]) => {
  if (!checkedMethods.includes(request.method)) return false
  if (isExcluded(new URL(request.url).pathname, exclude)) return false
  const contentType = request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
  return contentType === undefined || contentType === '' || simpleContentTypes.includes(contentType)
}

/** Reads the token from the `X-CSRF-Token` header, or else from the `_csrf` form field. */
export const submittedCsrfToken = async (request: Request) => {
  const header = request.headers.get(csrfHeaderName)
  if (header) return header
  const contentType = request.headers.get('content-type') ?? ''
  if (!/^(application\/x-www-form-urlencoded|multipart\/form-data)/i.test(contentType)) {
    return undefined
  }
  // Clone so the page, endpoint or action can still read the body. A body that does not
  // parse as its content type carries no token.
  const form = await request
    .clone()
    .formData()
    .catch(() => undefined)
  const value = form?.get(csrfFieldName)
  return typeof value === 'string' ? value : undefined
}

/** Compares in time that depends only on the length, so the comparison leaks no prefix. */
export const csrfTokensMatch = (expected: string, actual: string) => {
  if (expected.length !== actual.length) return false
  const difference = Array.from(expected).reduce(
    (bits, char, index) => bits | (char.charCodeAt(0) ^ actual.charCodeAt(index)),
    0,
  )
  return difference === 0
}

export const createCsrfToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
