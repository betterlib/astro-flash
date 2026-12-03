import { describe, expect, it } from 'vitest'
import { createSigner } from './signer'

describe('createSigner', () => {
  const signer = createSigner('test-secret')

  it('returns the original text for a value it signed', async () => {
    const text = JSON.stringify([{ text: 'Saved ✓ 保存しました' }])

    expect(await signer.verify(await signer.sign(text))).toBe(text)
  })

  it('produces a value that needs no cookie encoding', async () => {
    expect(await signer.sign('{"a":"b c;d"}')).toMatch(/^[\w-]+\.[\w-]+$/)
  })

  it('rejects a value signed with another secret', async () => {
    const forged = await createSigner('other-secret').sign('x')

    expect(await signer.verify(forged)).toBeUndefined()
  })

  it('rejects an altered payload', async () => {
    const [, signature] = (await signer.sign('original')).split('.')
    const altered = `${btoa('altered').replace(/=+$/, '')}.${signature}`

    expect(await signer.verify(altered)).toBeUndefined()
  })

  it.each([
    ['no separator', 'abc'],
    ['an extra part', 'a.b.c'],
    ['characters outside base64', '***.***'],
    ['an empty value', ''],
  ])('rejects a malformed value with %s', async (_, value) => {
    expect(await signer.verify(value)).toBeUndefined()
  })
})
