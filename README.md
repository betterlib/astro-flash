# astro-flash

> Flash messages for Astro that survive one redirect, with Actions integration

[![npm](https://img.shields.io/npm/v/astro-flash)](https://www.npmjs.com/package/astro-flash)
[![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/betterlib/astro-flash/ci.yml?branch=main)](https://github.com/betterlib/astro-flash/actions)
[![GitHub](https://img.shields.io/github/license/betterlib/astro-flash)](https://github.com/betterlib/astro-flash/blob/main/LICENSE)
[![Node](https://img.shields.io/node/v/astro-flash)](https://www.npmjs.com/package/astro-flash)

astro-flash adds `Astro.locals.flash`, the equivalent of Rails' `flash` and Laravel's `session()->flash()`. Queue a message while handling a form, redirect, and show the message once on the next page.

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

A message is `{ id, type, text, data? }`. `data` must be JSON-serializable.

## Options

```js
flash({
  storage: 'auto', // 'auto' | 'session' | 'cookie'
  types: ['success', 'error', 'info', 'warning'],
  secret: process.env.FLASH_SECRET,
})
```

| Option | Default | Description |
| --- | --- | --- |
| `storage` | `'auto'` | Where messages wait between requests. See below |
| `types` | `['success', 'error', 'info', 'warning']` | Message types. Each becomes a method of `flash`. Names must be JavaScript identifiers and cannot be `add`, `now`, `peek`, `consume` or `keep` |
| `secret` | Random per build | Key that signs the flash cookie. Set one that stays the same across builds if several builds serve the same site; otherwise messages waiting in a browser are dropped after a redeploy |

### Storage

| Mode | Where | Use when |
| --- | --- | --- |
| `auto` | `session` if Astro sessions are configured, otherwise `cookie` | Most sites |
| `session` | One key of `Astro.session` | Astro 5.7 or later with a session driver. The build fails if sessions are not configured |
| `cookie` | One signed `HttpOnly`, `SameSite=Lax` cookie | Astro 4 and 5.0 to 5.6, sites without sessions, edge middleware. Holds about 4 KB |

`auto` decides from the final Astro config, so adapters that configure a session driver for you, such as `@astrojs/node`, select `session`. A request that has no `context.session` at run time, for example in edge middleware, falls back to the cookie.

## When messages are removed

A message is shown once. It is removed after the first response that shows a page: a `GET` that returns `text/html` with a 2xx status. That page does not have to render `<FlashMessages />`.

Removal is decided before the page body streams, because cookies and session changes have to be written with the response headers, and a layout renders after them. For the same reason, call `flash.keep()` from middleware, an action or page frontmatter, not from a layout or a child component.

These responses leave messages in place:

- Redirects, error pages, JSON and other non-HTML responses. An endpoint that returns messages to client code calls `flash.consume()`, which removes only the messages it returned.
- Prefetches marked with `Sec-Purpose: prefetch`, `Purpose: prefetch` or `X-Moz: prefetch`, including Astro's `<link rel="prefetch">` and speculation rules prefetches. Safari prefetches with a plain `fetch()` that cannot be told apart, so a prefetch in Safari removes the messages.
- Server island requests.

## Limitations

- Prerendered pages have no request to read messages from. `flash` returns no messages there, and `astro dev` logs a warning when a prerendered page reads them.
- Two requests that change messages at the same moment, for example from two tabs, can overwrite each other's changes.
- With Astro 7's advanced routing (`src/fetch.ts`), the integration runs only if your handler calls `middleware()`.

## Requirements

- Astro 4.15 or later, up to 7.x
- Node.js 22.12 or later
- An on-demand rendered route (`output: 'server'`, or `export const prerender = false`)

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](./CONTRIBUTING.md) for details.

## License

Distributed under the [MIT License](./LICENSE).
