import { ActionError, defineAction } from 'astro:actions'
import { z } from 'astro/zod'

export const server = {
  updateProfile: defineAction({
    accept: 'form',
    input: z.object({ email: z.string().email(), password: z.string().min(1) }),
    handler: async ({ email }) => {
      if (email === 'taken@example.com') {
        throw new ActionError({ code: 'CONFLICT', message: 'Email already taken' })
      }
      return { email }
    },
  }),
}
