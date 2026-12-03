import { describe, expect, it } from 'vitest'
import { createFlash } from './flash'
import type { FlashMessage } from './message'

const types = ['success', 'error'] as const
type Type = (typeof types)[number]

const storedMessage = (id: string, text = id): FlashMessage<Type> => ({ id, type: 'success', text })

const actions = { success: { save: 'Saved' }, error: true, inputError: undefined } as const

const setup = (stored: FlashMessage<Type>[] = []) =>
  createFlash({ types, readStored: () => stored, manualActionMessages: actions })

describe('createFlash', () => {
  it('queues messages from type methods and add() for the next request', () => {
    const { flash, remaining } = setup()
    flash.success('Saved', { id: 1 })
    flash.add('error', 'Failed')

    const next = remaining([], 'other')

    expect(next).toMatchObject([
      { type: 'success', text: 'Saved', data: { id: 1 } },
      { type: 'error', text: 'Failed' },
    ])
    expect(next[1]).not.toHaveProperty('data')
  })

  it('keeps queued messages out of this request', async () => {
    const { flash } = setup()
    flash.success('Saved')

    expect(await flash.peek()).toEqual([])
  })

  it('keeps stored messages when nothing read them and the response is not a page view', () => {
    const stored = [storedMessage('a')]

    expect(setup(stored).remaining(stored, 'other')).toEqual(stored)
  })

  it('drops every stored message on a page view, even before a component reads them', () => {
    const stored = [storedMessage('a'), storedMessage('b')]

    expect(setup(stored).remaining(stored, 'page-view')).toEqual([])
  })

  it('still serves the stored messages to a component that renders after the page view', async () => {
    const stored = [storedMessage('a')]
    const { flash, remaining } = setup(stored)
    remaining(stored, 'page-view')

    expect(await flash.consume()).toEqual(stored)
  })

  it('keeps messages a prefetch rendered, even if a component consumed them', async () => {
    const stored = [storedMessage('a')]
    const { flash, remaining } = setup(stored)
    await flash.consume()

    expect(remaining(stored, 'background-html')).toEqual(stored)
  })

  it('removes only consumed messages on a response that is not a page view', async () => {
    const stored = [storedMessage('a')]
    const { flash, remaining } = setup(stored)
    const consumed = await flash.consume()

    expect(consumed).toEqual([storedMessage('a')])
    expect(remaining([...stored, storedMessage('b')], 'other')).toEqual([storedMessage('b')])
  })

  it('leaves messages in place after peek()', async () => {
    const stored = [storedMessage('a')]
    const { flash, remaining } = setup(stored)

    expect(await flash.peek()).toEqual(stored)
    expect(remaining(stored, 'other')).toEqual(stored)
  })

  it('keeps read messages for one more request after keep()', () => {
    const stored = [storedMessage('a')]
    const { flash, remaining, isKept } = setup(stored)
    flash.keep()
    flash.error('New')

    expect(remaining(stored, 'page-view')).toMatchObject([
      storedMessage('a'),
      { type: 'error', text: 'New' },
    ])
    expect(isKept()).toBe(true)
  })

  it('shows now() messages in this request only, once', async () => {
    const stored = [storedMessage('a')]
    const { flash, remaining } = setup(stored)
    flash.now('error', 'Invalid')

    expect(await flash.peek()).toMatchObject([
      storedMessage('a'),
      { type: 'error', text: 'Invalid' },
    ])
    expect(await flash.consume()).toHaveLength(2)
    expect(await flash.consume()).toEqual([storedMessage('a')])
    expect(remaining(stored, 'other')).toEqual([])
  })

  it('gives each message a distinct id', () => {
    const { flash, remaining } = setup()
    flash.success('One')
    flash.success('Two')

    const [first, second] = remaining([], 'other')

    expect(first?.id).not.toBe(second?.id)
  })

  it('shows the configured message for an action result in this request', async () => {
    const { flash, remaining } = setup()
    flash.fromActionResult({ error: { message: 'Not allowed' } })
    flash.fromActionResult({}, 'save')

    expect(await flash.peek()).toMatchObject([
      { type: 'error', text: 'Not allowed' },
      { type: 'success', text: 'Saved' },
    ])
    expect(remaining([], 'other')).toEqual([])
  })

  it('ignores action results where the middleware handles actions', async () => {
    const { flash } = createFlash({ types, readStored: () => [], manualActionMessages: false })
    flash.fromActionResult({ error: { message: 'Not allowed' } })

    expect(await flash.peek()).toEqual([])
  })
})
