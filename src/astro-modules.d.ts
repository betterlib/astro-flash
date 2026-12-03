// The Astro language server types .astro imports in user projects; plain tsc needs this stub.
declare module '*.astro' {
  const Component: import('astro/runtime/server/index.js').AstroComponentFactory
  export default Component
}
