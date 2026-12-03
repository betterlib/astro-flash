import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts', 'src/middleware.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  // Node >= 22 supports ES2024
  target: 'node22',
  platform: 'neutral',
  // The middleware runs inside the user's Astro build, which provides this module.
  external: ['virtual:astro-flash/config'],
})
