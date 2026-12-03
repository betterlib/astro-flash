import { describe, expect, it } from 'vitest'
import { actionResultMessage } from './result-message'

const defaults = { success: undefined, error: true, inputError: undefined } as const
const actionError = (message: string) => ({ error: { message, type: 'AstroActionError' } })
const inputError = {
  error: { message: 'Failed to validate: [...]', type: 'AstroActionInputError' },
}

describe('actionResultMessage', () => {
  it('by default shows the ActionError message and nothing on success or input errors', () => {
    expect(actionResultMessage(defaults, actionError('Not allowed'), 'save')).toEqual({
      type: 'error',
      text: 'Not allowed',
    })
    expect(actionResultMessage(defaults, {}, 'save')).toBeUndefined()
    expect(actionResultMessage(defaults, inputError, 'save')).toBeUndefined()
  })

  it('shows nothing for an ActionError created without a message', () => {
    expect(actionResultMessage(defaults, actionError(''), 'save')).toBeUndefined()
  })

  it('uses a fixed error text in place of the error message', () => {
    expect(
      actionResultMessage({ ...defaults, error: 'Something went wrong' }, actionError('x'), 'save'),
    ).toEqual({ type: 'error', text: 'Something went wrong' })
  })

  it('shows no error message when error is false', () => {
    expect(actionResultMessage({ ...defaults, error: false }, actionError('x'), 'save')).toBe(
      undefined,
    )
  })

  it('uses inputError for validation failures', () => {
    expect(
      actionResultMessage({ ...defaults, inputError: 'Check the form' }, inputError, 'save'),
    ).toEqual({ type: 'error', text: 'Check the form' })
  })

  it('uses one success text for every action', () => {
    expect(actionResultMessage({ ...defaults, success: 'Done' }, {}, undefined)).toEqual({
      type: 'success',
      text: 'Done',
    })
  })

  it('looks up success texts by action name', () => {
    const config = { ...defaults, success: { save: 'Saved', 'user.delete': 'Deleted' } }

    expect(actionResultMessage(config, {}, 'user.delete')?.text).toBe('Deleted')
    expect(actionResultMessage(config, {}, 'other')).toBeUndefined()
    expect(actionResultMessage(config, {}, undefined)).toBeUndefined()
    expect(actionResultMessage(config, {}, 'constructor')).toBeUndefined()
  })
})
