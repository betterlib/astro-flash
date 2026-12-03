const encoder = new TextEncoder()

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')

const fromBase64Url = (text: string) => {
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/**
 * Signs text with HMAC-SHA256 so a client cannot forge or alter it.
 * `sign` returns cookie-safe `payload.signature`; `verify` returns the original text,
 * or `undefined` when the signature does not match or the input is malformed.
 */
export const createSigner = (secret: string) => {
  const key = crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )

  const sign = async (text: string) => {
    const payload = encoder.encode(text)
    const signature = await crypto.subtle.sign('HMAC', await key, payload)
    return `${toBase64Url(payload)}.${toBase64Url(new Uint8Array(signature))}`
  }

  const verify = async (signed: string) => {
    const [payload, signature, ...rest] = signed.split('.')
    if (payload === undefined || signature === undefined || rest.length > 0) return undefined
    // atob throws on characters outside base64, which is just another forged value here.
    const decoded = (() => {
      try {
        return { payload: fromBase64Url(payload), signature: fromBase64Url(signature) }
      } catch {
        return undefined
      }
    })()
    if (!decoded) return undefined
    // subtle.verify compares in constant time; comparing strings ourselves would not.
    const valid = await crypto.subtle.verify('HMAC', await key, decoded.signature, decoded.payload)
    return valid ? new TextDecoder().decode(decoded.payload) : undefined
  }

  return { sign, verify }
}
