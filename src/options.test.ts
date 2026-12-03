import { describe, expect, it } from 'vitest'
import { resolveOptions } from './options'

describe('resolveOptions', () => {
  it('defaults to auto storage, the four standard types and a random secret', () => {
    const resolved = resolveOptions({})

    expect(resolved.storage).toBe('auto')
    expect(resolved.types).toEqual(['success', 'error', 'info', 'warning'])
    expect(resolved.secret).toMatch(/^[0-9a-f]{64}$/)
    expect(resolveOptions({}).secret).not.toBe(resolved.secret)
  })

  it('keeps the given storage, types and secret', () => {
    expect(resolveOptions({ storage: 'cookie', types: ['notice'], secret: 's' })).toEqual({
      storage: 'cookie',
      types: ['notice'],
      secret: 's',
    })
  })

  it.each([
    ['no types', { types: [] }, /at least one/],
    ['a type that is not an identifier', { types: ['bad-name'] }, /identifier/],
    ['a type named like a flash method', { types: ['consume'] }, /clashes/],
    ['duplicate types', { types: ['a', 'a'] }, /duplicates/],
    ['an empty secret', { secret: '' }, /secret/],
  ])('rejects %s', (_, options, message) => {
    expect(() => resolveOptions(options)).toThrow(message)
  })
})
