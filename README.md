# astro-flash

> Flash messages for Astro that survive one redirect, with Actions integration

[![npm](https://img.shields.io/npm/v/astro-flash)](https://www.npmjs.com/package/astro-flash)
[![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/betterlib/astro-flash/ci.yml?branch=main)](https://github.com/betterlib/astro-flash/actions)
[![GitHub](https://img.shields.io/github/license/betterlib/astro-flash)](https://github.com/betterlib/astro-flash/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/astro-flash)](https://www.npmjs.com/package/astro-flash)

astro-flash adds `Astro.locals.flash`, the equivalent of Rails' `flash` and Laravel's `session()->flash()`. Queue a message while handling a form, redirect, and show the message once on the next page.

It also fits Astro Actions into the same flow. Form actions redirect after they run (Post/Redirect/Get), their errors become messages, and two opt-in features build on the same storage: refilling a form after a validation error, and CSRF tokens.

## Install

```sh
npx astro add astro-flash
```

Or install it and add the integration yourself:

```sh
npm install astro-flash
```

```js
// astro.config.mjs
import { defineConfig } from 'astro/config'
import flash from 'astro-flash'

export default defineConfig({
  output: 'server',
  integrations: [flash()],
})
```

## Usage

Queue a message from an endpoint, an action, middleware or page frontmatter:

```ts
// src/pages/profile.ts
import type { APIRoute } from 'astro'

export const POST: APIRoute = async ({ locals, redirect }) => {
  // ...save the profile
  locals.flash.success('Profile saved')
  return redirect('/profile', 303)
}
```

Render the messages, usually in a layout. `<FlashMessages />` has no styles: pass a function to render each message.

```astro
---
import { FlashMessages } from 'astro-flash/components'
---

<FlashMessages>
  {(message) => <p class={`flash flash-${message.type}`}>{message.text}</p>}
</FlashMessages>
```

Without a function, each message renders as `<p data-flash-type="success">Profile saved</p>`.

## API

`Astro.locals.flash` is typed from the `types` option, so `flash.success()` and the others autocomplete.

| Method | What it does |
| --- | --- |
| `flash.success(text, data?)`, and one method per type | Queues a message for the next request |
| `flash.add(type, text, data?)` | Queues a message with the type given as a string |
| `flash.now(type, text, data?)` | Shows a message in this request only, for a page that renders without redirecting |
| `await flash.peek()` | Returns this request's messages without marking them as read |
| `await flash.consume()` | Returns this request's messages and marks them as read. `<FlashMessages />` uses this |
| `flash.keep()` | Keeps this request's messages for one more request |
| `flash.fromActionResult(result, actionName?)` | Shows the message the `actions` option sets for an action result. Needed on Astro 4 only; see [Actions](#actions) |

A message is `{ id, type, text, data? }`. `data` must be JSON-serializable.

## Actions

On Astro 5 and later, astro-flash handles actions submitted from a form (`<form method="POST" action={actions.updateProfile}>`):

1. It runs the action, then queues a message for the result: by default the `message` of an `ActionError`, and nothing on success.
2. It keeps the result and redirects with `303`: back to the form page (from `Referer`) when the action failed, to the page the form posted to when it succeeded.
3. On that page, `Astro.getActionResult()` returns the result as if no redirect had happened, so field errors still render.

A reload after submitting no longer posts the form again. Actions called from client code with `actions.updateProfile()` are not redirected; messages they queue show on the next page load.

Set the messages with the `actions` option:

```js
flash({
  actions: {
    success: { updateProfile: 'Profile saved', deleteAccount: 'Account deleted' },
    error: true, // the ActionError message; or a string for every error; or false
    inputError: 'Check the highlighted fields',
  },
})
```

`success` can also be one string for every action. `inputError` is used instead of `error` when input validation fails; it is off by default because pages usually show field errors instead. Pass `actions: false` to leave form actions to Astro.

Astro 4 has no API for this, so Astro itself redirects after form actions and astro-flash does not. Call `flash.fromActionResult()` on the page that renders the result to show the same messages. It does nothing on Astro 5 and later, so the same page works on every version.

```astro
---
import { actions } from 'astro:actions'

const result = Astro.getActionResult(actions.updateProfile)
if (result) Astro.locals.flash.fromActionResult(result, 'updateProfile')
---
```

## Refilling forms

With `oldInput: true`, a form action that fails input validation keeps the submitted values for the next page, like Laravel's `old()`:

```astro
<input name="email" value={Astro.locals.old('email', user.email)} />
```

| Method | Returns |
| --- | --- |
| `Astro.locals.old(name, fallback?)` | The first submitted value of the field, or `fallback` if the field was not submitted |
| `Astro.locals.old.all(name)` | Every submitted value, for checkboxes and multi-selects |

Fields whose name contains `password`, files and `_csrf` are never kept. Add more names with `oldInput: { except: ['cardNumber'] }`. The values are used once, like messages. With cookie storage, values that do not fit in the cookie are dropped with a warning. This needs Astro 5 or later.

## CSRF protection

Astro's `security.checkOrigin` rejects cross-site form submissions by their `Origin` header. Where that header is missing or rewritten, for example behind some proxies, turn on `csrf` as well:

```js
flash({ csrf: { exclude: ['/webhooks/*'] } })
```

Then put `<CsrfToken />` inside every form:

```astro
---
import { CsrfToken } from 'astro-flash/components'
---

<form method="POST">
  <CsrfToken />
  <!-- fields -->
</form>
```

Every visitor gets a random token, kept in the same storage as messages. `POST`, `PUT`, `PATCH` and `DELETE` requests with a form, `text/plain` or missing content type must send it in the `_csrf` field or the `X-CSRF-Token` header, or they get a `403`. JSON requests are not checked, because browsers do not send them cross-site without a CORS preflight. `Astro.locals.csrfToken` holds the token for client code. `exclude` lists paths that skip the check; a path ending in `*` matches a prefix.

Calling an action from client code with a `FormData` argument posts a multipart form to `/_actions/<name>`, so it needs the token too. The Actions client cannot add headers, so either add a `_csrf` entry to the `FormData` from `Astro.locals.csrfToken`, or exclude `/_actions/*` and rely on `security.checkOrigin` there.

## Options

```js
flash({
  storage: 'auto', // 'auto' | 'session' | 'cookie'
  types: ['success', 'error', 'info', 'warning'],
  secret: process.env.FLASH_SECRET,
  actions: { error: true },
  oldInput: false,
  csrf: false,
})
```

| Option | Default | Description |
| --- | --- | --- |
| `storage` | `'auto'` | Where state waits between requests. See below |
| `types` | `['success', 'error', 'info', 'warning']` | Message types. Each becomes a method of `flash`. Names must be JavaScript identifiers and cannot be `add`, `now`, `peek`, `consume`, `keep` or `fromActionResult`. Action messages use the `success` and `error` types |
| `secret` | Random per build | Key that signs the cookie. Set one that stays the same across builds if several builds serve the same site; otherwise state waiting in a browser is dropped after a redeploy |
| `actions` | `{ error: true }` | Messages for form actions, or `false`. See [Actions](#actions) |
| `oldInput` | `false` | `true` or `{ except }`. See [Refilling forms](#refilling-forms) |
| `csrf` | `false` | `true` or `{ exclude }`. See [CSRF protection](#csrf-protection) |

### Storage

| Mode | Where | Use when |
| --- | --- | --- |
| `auto` | `session` if Astro sessions are configured, otherwise `cookie` | Most sites |
| `session` | One key of `Astro.session` | Astro 5.7 or later with a session driver. The build fails if sessions are not configured |
| `cookie` | One signed `HttpOnly`, `SameSite=Lax` cookie | Astro 4 and 5.0 to 5.6, sites without sessions, edge middleware. Holds about 4 KB |

`auto` decides from the final Astro config, so adapters that configure a session driver for you, such as `@astrojs/node`, select `session`. A request that has no `context.session` at run time, for example in edge middleware, falls back to the cookie.

## When messages are removed

A message is shown once. It is removed after the first response that shows a page: a `GET` that returns `text/html` and is not a redirect. Error pages count, because Astro answers a failed form action with a `400` page. The page does not have to render `<FlashMessages />`. Kept action results and old input are removed at the same time.

Removal is decided before the page body streams, because cookies and session changes have to be written with the response headers, and a layout renders after them. For the same reason, call `flash.keep()` from middleware, an action or page frontmatter, not from a layout or a child component.

These responses leave messages in place:

- Redirects, JSON and other non-HTML responses. An endpoint that returns messages to client code calls `flash.consume()`, which removes only the messages it returned.
- Prefetches marked with `Sec-Purpose: prefetch`, `Purpose: prefetch` or `X-Moz: prefetch`, including Astro's `<link rel="prefetch">` and speculation rules prefetches. Safari prefetches with a plain `fetch()` that cannot be told apart, so a prefetch in Safari removes the messages.
- Server island requests.

## Limitations

- Prerendered pages have no request to read state from. `flash` returns no messages there, `<CsrfToken />` renders an empty token, and `astro dev` logs a warning when a prerendered page reads either.
- Two requests that change state at the same moment, for example from two tabs, can overwrite each other's changes.
- With Astro 7's advanced routing (`src/fetch.ts`), see [below](#advanced-routing-in-astro-7).

### Advanced routing in Astro 7

A custom `src/fetch.ts` handler decides which parts of Astro run. astro-flash needs three things from it: call `middleware()`, call `actions()` inside it so astro-flash sees form actions first, and copy `Astro.cookies` onto the response, which Astro 7.4 does not do for custom handlers. This handler works:

```ts
// src/fetch.ts
import { actions, FetchState, middleware, notFound, pages, redirects, sessions } from 'astro/fetch'

export default {
  async fetch(request: Request) {
    const state = new FetchState(request)
    await sessions(state)
    try {
      const response =
        (await redirects(state)) ??
        (await notFound(state)) ??
        (await middleware(state, async () => (await actions(state)) ?? pages(state)))
      for (const cookie of state.cookies.headers()) response.headers.append('set-cookie', cookie)
      return response
    } finally {
      await state.finalizeAll()
    }
  },
}
```

## Requirements

- Astro 4.15 or later, up to 7.x. Form action redirects and `oldInput` need Astro 5 or later
- Node.js 22.12 or later
- An on-demand rendered route (`output: 'server'`, or `export const prerender = false`)

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## License

Distributed under the [MIT License](./LICENSE).
