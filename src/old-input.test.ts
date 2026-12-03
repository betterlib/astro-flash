import { describe, expect, it } from 'vitest'
import { createOldInput, pickOldInput } from './old-input'

describe('pickOldInput', () => {
  it('keeps text values, and every value of a repeated field', () => {
    const form = new FormData()
    form.append('email', 'a@example.com')
    form.append('tags', 'x')
    form.append('tags', 'y')

    expect(pickOldInput(form, [])).toEqual({ email: ['a@example.com'], tags: ['x', 'y'] })
  })

  it('leaves out passwords, files, the CSRF token and excluded names', () => {
    const form = new FormData()
    form.append('password', 'secret')
    form.append('newPassword', 'secret')
    form.append('PASSWORD_confirmation', 'secret')
    form.append('avatar', new Blob(['x']), 'a.png')
    form.append('_csrf', 'token')
    form.append('cardNumber', '4242')
    form.append('name', 'Ada')

    expect(pickOldInput(form, ['cardNumber'])).toEqual({ name: ['Ada'] })
  })
})

describe('createOldInput', () => {
  const old = createOldInput({ email: ['a@example.com'], tags: ['x', 'y'], empty: [''] })

  it('returns the first value of a field', () => {
    expect(old('tags')).toBe('x')
    expect(old.all('tags')).toEqual(['x', 'y'])
  })

  it('returns the fallback only when the field was not submitted', () => {
    expect(old('missing', 'default')).toBe('default')
    expect(old('missing')).toBeUndefined()
    expect(old('empty', 'default')).toBe('')
    expect(old.all('missing')).toEqual([])
  })

  it('does not read inherited properties as fields', () => {
    expect(old('constructor')).toBeUndefined()
    expect(old.all('toString')).toEqual([])
  })
})
