import { describe, expect, it } from 'vitest'
import { resolveOptions } from './options'

describe('resolveOptions', () => {
  it('defaults to auto storage, the four standard types, a random secret and error messages only', () => {
    const resolved = resolveOptions({})

    expect(resolved).toMatchObject({
      storage: 'auto',
      types: ['success', 'error', 'info', 'warning'],
      actions: { success: undefined, error: true, inputError: undefined },
      oldInput: false,
      csrf: false,
    })
    expect(resolved.secret).toMatch(/^[0-9a-f]{64}$/)
    expect(resolveOptions({}).secret).not.toBe(resolved.secret)
  })

  it('keeps the given values', () => {
    expect(
      resolveOptions({
        storage: 'cookie',
        types: ['success', 'error'],
        secret: 's',
        actions: { success: 'Done', error: 'Failed', inputError: 'Check the form' },
        oldInput: { except: ['card'] },
        csrf: { exclude: ['/hooks/*'] },
      }),
    ).toEqual({
      storage: 'cookie',
      types: ['success', 'error'],
      secret: 's',
      actions: { success: 'Done', error: 'Failed', inputError: 'Check the form' },
      oldInput: { except: ['card'] },
      csrf: { exclude: ['/hooks/*'] },
    })
  })

  it('turns features on with true and off with false', () => {
    expect(resolveOptions({ oldInput: true, csrf: true, actions: false })).toMatchObject({
      oldInput: { except: [] },
      csrf: { exclude: [] },
      actions: false,
    })
  })

  it('allows types without error when action error messages are off', () => {
    expect(resolveOptions({ types: ['notice'], actions: { error: false } }).types).toEqual([
      'notice',
    ])
    expect(resolveOptions({ types: ['notice'], actions: false }).types).toEqual(['notice'])
  })

  it.each([
    ['no types', { types: [] }, /at least one/],
    ['a type that is not an identifier', { types: ['bad-name'] }, /identifier/],
    ['a type named like a flash method', { types: ['consume'] }, /clashes/],
    ['duplicate types', { types: ['a', 'a'] }, /duplicates/],
    ['an empty secret', { secret: '' }, /secret/],
    ['action error messages without an error type', { types: ['notice'] }, /"error" type/],
    [
      'action success messages without a success type',
      { types: ['error'], actions: { success: 'Done' } },
      /"success" type/,
    ],
  ])('rejects %s', (_, options, message) => {
    expect(() => resolveOptions(options)).toThrow(message)
  })
})
