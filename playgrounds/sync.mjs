// Copies the shared Astro project into each playgrounds/astro-* directory.
import { cp, readdir } from 'node:fs/promises'

const root = new URL('./', import.meta.url)
const shared = new URL('shared/', root)
const playgrounds = (await readdir(root)).filter((name) => name.startsWith('astro-'))

for (const name of playgrounds) {
  await cp(shared, new URL(`${name}/`, root), { recursive: true })
}
console.log(`Synced ${playgrounds.join(', ')}`)
