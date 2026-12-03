import node from '@astrojs/node'
import { defineConfig } from 'astro/config'
import flash from 'astro-flash'

export default defineConfig({
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  // Astro 5.18 ignores the Host header unless it is allowed, which fails the origin check.
  security: { allowedDomains: [{ hostname: 'localhost' }] },
  integrations: [
    flash({
      storage: process.env.FLASH_STORAGE ?? 'auto',
      actions: { success: { updateProfile: 'Profile saved' }, inputError: 'Check the form' },
      oldInput: true,
      csrf: { exclude: ['/api/*'] },
    }),
  ],
})
