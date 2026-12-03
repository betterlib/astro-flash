// Starts a built playground and checks astro-flash over HTTP.
// Usage: node playgrounds/smoke.mjs <playground-dir> <cookie|session>
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { basename } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const [dir, expectedStorage] = process.argv.slice(2)
if (!dir || !['cookie', 'session'].includes(expectedStorage)) {
  throw new Error('Usage: node playgrounds/smoke.mjs <playground-dir> <cookie|session>')
}
// Astro 4 has no getActionContext(), so it redirects form actions itself and keeps no old input.
const astro4 = basename(dir) === 'astro-4'

const port = 4300 + Math.floor(Math.random() * 500)
const origin = `http://localhost:${port}`
const server = spawn(process.execPath, ['dist/server/entry.mjs'], {
  cwd: dir,
  env: { ...process.env, HOST: 'localhost', PORT: String(port) },
  stdio: ['ignore', 'inherit', 'inherit'],
})

const jar = new Map()
const request = async (path, init = {}) => {
  const response = await fetch(new URL(path, origin), {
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

const html = async (path, headers) => (await request(path, { headers })).text()
const flashTexts = (page) =>
  [...page.matchAll(/<p class="flash flash-(\w+)">(.*?)<\/p>/g)].map(
    ([, type, text]) => `${type}:${text}`,
  )
const attribute = (page, pattern) => page.match(pattern)?.[1]?.replaceAll('&amp;', '&')
// Astro leaves out an empty value attribute, so a missing one reads as ''.
const inputValue = (page, name) => {
  const input = page.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))?.[0] ?? ''
  return attribute(input, /value="([^"]*)"/) ?? ''
}

const post = (path, fields, headers = {}) =>
  request(path, {
    method: 'POST',
    headers: {
      origin,
      referer: `${origin}/profile`,
      'content-type': 'application/x-www-form-urlencoded',
      ...headers,
    },
    body: new URLSearchParams(fields),
  })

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

  const home = await html('/')
  assertEqual(flashTexts(home), [], 'no message before submitting')
  const token = attribute(home, /name="_csrf" value="([0-9a-f]{64})"/)
  assertEqual(typeof token, 'string', 'a page renders the CSRF token')

  const submit = (text) => post('/submit', { text, _csrf: token })

  // Flash messages
  const redirect = await submit('Hello <b>')
  assertEqual(redirect.status, 303, 'form POST redirects')
  assertEqual(
    jar.has('astro-flash'),
    expectedStorage === 'cookie',
    `state is kept in the ${expectedStorage}`,
  )
  assertEqual(flashTexts(await html('/')), ['success:Hello &lt;b&gt;'], 'message shows after redirect')
  assertEqual(flashTexts(await html('/')), [], 'message shows only once')

  await submit('Prefetched')
  assertEqual(
    flashTexts(await html('/', { 'sec-purpose': 'prefetch' })),
    ['success:Prefetched'],
    'prefetch renders the message',
  )
  assertEqual(flashTexts(await html('/')), ['success:Prefetched'], 'prefetch does not use it up')

  await submit('First')
  await submit('Second')
  assertEqual(flashTexts(await html('/')), ['success:First', 'success:Second'], 'messages accumulate')

  await submit('As JSON')
  const json = await (await request('/api/flash.json')).json()
  assertEqual(
    json.map(({ text }) => text),
    ['As JSON'],
    'an endpoint can consume messages',
  )
  assertEqual(flashTexts(await html('/')), [], 'consumed messages are gone')

  assertEqual(flashTexts(await html('/now')), ['info:Shown without a redirect'], 'now() shows at once')
  assertEqual(flashTexts(await html('/')), [], 'now() does not carry over')

  assertEqual((await request('/static')).status, 200, 'prerendered page still serves')

  // CSRF
  assertEqual((await post('/submit', { text: 'x' })).status, 403, 'a form without the token fails')
  assertEqual(
    (await post('/submit', { text: 'x', _csrf: 'f'.repeat(64) })).status,
    403,
    'a form with a wrong token fails',
  )
  assertEqual(
    (await post('/submit', { text: 'Header' }, { 'x-csrf-token': token })).status,
    303,
    'the X-CSRF-Token header is accepted',
  )
  assertEqual(flashTexts(await html('/')), ['success:Header'], 'the header-token submit worked')

  // Form actions
  const profile = await html('/profile')
  // The action attribute is a query string relative to the form page.
  const actionPath = new URL(attribute(profile, /<form method="post" action="([^"]+)"/), `${origin}/profile`).href
  const submitProfile = (email) =>
    post(actionPath, { email, password: 'hunter2', _csrf: token })

  const invalid = await submitProfile('not-an-email')
  assertEqual([302, 303].includes(invalid.status), true, 'an invalid form action redirects')
  const afterInvalid = await html('/profile')
  assertEqual(flashTexts(afterInvalid), ['error:Check the form'], 'inputError message shows')
  assertEqual(
    afterInvalid.includes('class="field-error"'),
    true,
    'getActionResult() still has the field errors after the redirect',
  )
  if (!astro4) {
    assertEqual(
      inputValue(afterInvalid, 'email'),
      'not-an-email',
      'old input refills the email',
    )
    assertEqual(
      inputValue(afterInvalid, 'password'),
      '',
      'old input never keeps the password',
    )
    assertEqual(
      inputValue(await html('/profile'), 'email'),
      '',
      'old input is used only once',
    )
  }

  await submitProfile('taken@example.com')
  assertEqual(
    flashTexts(await html('/profile')),
    ['error:Email already taken'],
    'an ActionError message shows',
  )

  const saved = await submitProfile('ada@example.com')
  if (!astro4) {
    assertEqual(saved.status, 303, 'a successful form action redirects with 303')
    assertEqual(saved.headers.get('location'), '/profile', 'it redirects to the posted page')
  }
  const afterSave = await html('/profile')
  assertEqual(flashTexts(afterSave), ['success:Profile saved'], 'the success message shows')
  assertEqual(afterSave.includes('ada@example.com</p>'), true, 'the action data survives the redirect')
  assertEqual(flashTexts(await html('/profile')), [], 'the action result is used only once')
} finally {
  server.kill()
  await once(server, 'exit')
}
