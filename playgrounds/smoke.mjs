// Builds nothing: starts a built playground and checks the flash message flow over HTTP.
// Usage: node playgrounds/smoke.mjs <playground-dir> <cookie|session>
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'

const [dir, expectedStorage] = process.argv.slice(2)
if (!dir || !['cookie', 'session'].includes(expectedStorage)) {
  throw new Error('Usage: node playgrounds/smoke.mjs <playground-dir> <cookie|session>')
}

const port = 4300 + Math.floor(Math.random() * 500)
const origin = `http://localhost:${port}`
const server = spawn(process.execPath, ['dist/server/entry.mjs'], {
  cwd: dir,
  env: { ...process.env, HOST: 'localhost', PORT: String(port) },
  stdio: ['ignore', 'inherit', 'inherit'],
})

const jar = new Map()
const request = async (path, init = {}) => {
  const response = await fetch(`${origin}${path}`, {
    redirect: 'manual',
    ...init,
    headers: {
      cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; '),
      ...init.headers,
    },
  })
  for (const header of response.headers.getSetCookie()) {
    const [pair] = header.split(';')
    const [name, value] = pair.split('=')
    const expired = /max-age=0|expires=thu, 01 jan 1970/i.test(header)
    if (expired) jar.delete(name)
    else jar.set(name, value)
  }
  return response
}

const submit = (text) =>
  request('/submit', {
    method: 'POST',
    headers: { origin, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ text }),
  })

const flashTexts = async (path, headers) => {
  const html = await (await request(path, { headers })).text()
  return [...html.matchAll(/<p class="flash flash-(\w+)">(.*?)<\/p>/g)].map(
    ([, type, text]) => `${type}:${text}`,
  )
}

const assertEqual = (actual, expected, label) => {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)]
  if (a !== e) throw new Error(`${label}: expected ${e}, got ${a}`)
  console.log(`ok - ${label}`)
}

const waitForServer = async () => {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      await fetch(origin)
      return
    } catch {
      await delay(100)
    }
  }
  throw new Error(`Server did not start on ${origin}`)
}

try {
  await waitForServer()

  assertEqual(await flashTexts('/'), [], 'no message before submitting')

  const redirect = await submit('Hello <b>')
  assertEqual(redirect.status, 303, 'form POST redirects')
  assertEqual(
    jar.has('astro-flash'),
    expectedStorage === 'cookie',
    `messages are kept in the ${expectedStorage}`,
  )
  assertEqual(await flashTexts('/'), ['success:Hello &lt;b&gt;'], 'message shows after redirect')
  assertEqual(await flashTexts('/'), [], 'message shows only once')

  await submit('Prefetched')
  assertEqual(
    await flashTexts('/', { 'sec-purpose': 'prefetch' }),
    ['success:Prefetched'],
    'prefetch renders the message',
  )
  assertEqual(await flashTexts('/'), ['success:Prefetched'], 'prefetch does not use it up')

  await submit('First')
  await submit('Second')
  assertEqual(await flashTexts('/'), ['success:First', 'success:Second'], 'messages accumulate')

  await submit('As JSON')
  const json = await (await request('/api/flash.json')).json()
  assertEqual(
    json.map(({ text }) => text),
    ['As JSON'],
    'an endpoint can consume messages',
  )
  assertEqual(await flashTexts('/'), [], 'consumed messages are gone')

  assertEqual(await flashTexts('/now'), ['info:Shown without a redirect'], 'now() shows at once')
  assertEqual(await flashTexts('/'), [], 'now() does not carry over')

  assertEqual((await request('/static')).status, 200, 'prerendered page still serves')
} finally {
  server.kill()
  await once(server, 'exit')
}
