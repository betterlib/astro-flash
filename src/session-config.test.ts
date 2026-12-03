import { describe, expect, it } from 'vitest'
import { isSessionConfigured } from './session-config'

describe('isSessionConfigured', () => {
  it.each([
    ['Astro 4, which has no session option', {}, false],
    ['no driver', { session: {} }, false],
    ['sessions turned off', { session: false }, false],
    ['a driver object (Astro 6 and later)', { session: { driver: { entrypoint: 'x' } } }, true],
    ['a driver name (Astro 5.7)', { session: { driver: 'fs' } }, true],
    [
      'a driver without the experimental flag (Astro 5.0 to 5.6)',
      { session: { driver: 'fs' }, experimental: { session: false } },
      false,
    ],
    [
      'a driver with the experimental flag (Astro 5.0 to 5.6)',
      { session: { driver: 'fs' }, experimental: { session: true } },
      true,
    ],
  ])('%s', (_, config, expected) => {
    expect(isSessionConfigured(config)).toBe(expected)
  })
})
