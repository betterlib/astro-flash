import { describe, expect, it, vi } from 'vitest'
import { createFlash } from './flash'
import type { FlashMessage } from './message'

const types = ['success', 'error'] as const
type Type = (typeof types)[number]

const storedMessage = (id: string, text = id): FlashMessage<Type> => ({ id, type: 'success', text })

const setup = (stored: FlashMessage<Type>[] = []) => {
  const load = vi.fn(async () => stored)
  return { ...createFlash(types, load), load }
}

describe('createFlash', () => {
  it('queues messages from type methods and add() for the next request', async () => {
    const { flash, settle } = setup()
    flash.success('Saved', { id: 1 })
    flash.add('error', 'Failed')

    const next = await settle(false)

    expect(next).toMatchObject([
      { type: 'success', text: 'Saved', data: { id: 1 } },
      { type: 'error', text: 'Failed' },
    ])
    expect(next?.[1]).not.toHaveProperty('data')
  })

  it('keeps queued messages out of this request', async () => {
    const { flash } = setup()
    flash.success('Saved')

    expect(await flash.peek()).toEqual([])
  })

  it('does not touch the store when nothing was queued or read', async () => {
    const { settle, load } = setup([storedMessage('a')])

    expect(await settle(false)).toBeUndefined()
    expect(load).not.toHaveBeenCalled()
  })

  it('drops every stored message on a page view, even before a component reads them', async () => {
    const { settle } = setup([storedMessage('a'), storedMessage('b')])

    expect(await settle(true)).toEqual([])
  })

  it('still serves the stored messages to a component that renders after settling', async () => {
    const { flash, settle, load } = setup([storedMessage('a')])
    await settle(true)

    expect(await flash.consume()).toEqual([storedMessage('a')])
    expect(load).toHaveBeenCalledOnce()
  })

  it('reports no change on a page view when the store was empty', async () => {
    const { settle } = setup()

    expect(await settle(true)).toBeUndefined()
  })

  it('removes only consumed messages on a response that is not a page view', async () => {
    const stored = [storedMessage('a')]
    const { flash, settle } = setup(stored)
    const consumed = await flash.consume()
    stored.push(storedMessage('b'))

    expect(consumed).toEqual([storedMessage('a')])
    expect(await settle(false)).toEqual([storedMessage('b')])
  })

  it('leaves messages in place after peek()', async () => {
    const { flash, settle } = setup([storedMessage('a')])

    expect(await flash.peek()).toEqual([storedMessage('a')])
    expect(await settle(false)).toBeUndefined()
  })

  it('keeps read messages for one more request after keep()', async () => {
    const { flash, settle } = setup([storedMessage('a')])
    flash.keep()
    flash.error('New')

    expect(await settle(true)).toMatchObject([storedMessage('a'), { type: 'error', text: 'New' }])
  })

  it('merges stored messages that stay with newly queued ones', async () => {
    const { flash, settle } = setup([storedMessage('a')])
    flash.success('New')

    expect(await settle(false)).toMatchObject([storedMessage('a'), { text: 'New' }])
  })

  it('shows now() messages in this request only, once', async () => {
    const { flash, settle } = setup([storedMessage('a')])
    flash.now('error', 'Invalid')

    expect(await flash.peek()).toMatchObject([
      storedMessage('a'),
      { type: 'error', text: 'Invalid' },
    ])
    expect(await flash.consume()).toHaveLength(2)
    expect(await flash.consume()).toEqual([storedMessage('a')])
    expect(await settle(false)).toEqual([])
  })

  it('gives each message a distinct id', async () => {
    const { flash, settle } = setup()
    flash.success('One')
    flash.success('Two')

    const [first, second] = (await settle(false)) ?? []

    expect(first?.id).not.toBe(second?.id)
  })
})
