---
paths:
  - "server/**"
---

# Server routes

Loads when you touch `server/**`. It is the contract for every route that proxies Django. The browser calls
`/api/...` on the Nuxt server, which calls Django (`NUXT_API_BASE_URL`).

Related rules: `server-runtime.md` (middleware, plugins, edge cache), `multi-tenant.md` (the store and cache
keys), `auth.md` (allauth routes), `server-feeds.md` (sitemaps and RSS), `builder-server.md` (page builder and
editor routes), `openapi.md` (generated types).

## The four steps of a route

1. Validate input. Use `getValidatedQuery` / `readValidatedBody` from `nuxt/server` with the Zod schema itself,
   and `parseRouterParams` for path params.
2. Call Django with `useBackendFetch(event)`.
3. Validate the answer with `parseDataAs(data, zodSchema)` (`server/utils/parser.ts`).
4. End the `catch` with `return handleError(event, error)`.

`server/api/products/index.get.ts` is an example.

## Errors (`server/utils/error.ts`)

| Upstream result | What the browser gets |
|---|---|
| 4xx with a body | Django's body and status, unchanged |
| 401 for a token just replaced | 425 (`.claude/rules/auth.md`) |
| A 5xx, no body, or a failed schema | Thrown. A 5xx body never reaches the browser |
| A 5xx the route documents | `forwardUpstreamDocumentedError(event, error, schema)` returns it |

- Allauth routes use `handleAllAuthError` instead. It always throws, and the allauth client reads its wrapper at
  `error.data.data`. A flow route uses `forwardAllAuthFlow`, which returns an allauth 4xx body in that wrapper.
- A route that pipes Django's reply with `proxyRequest` uses `refuseUpstreamFault`.

## Store features

A route whose Django endpoint belongs to a store feature calls `requireStoreFeature(event, ...)`
(`server/utils/storeFeature.ts`) before it asks, cached or not, and answers 404 itself.

- Otherwise a stranger walking the routes is logged as the storefront asking for a switched-off feature.
- Name the features Django's gate needs. `test/unit/server/api/store-feature-gates.spec.ts` holds them per route
  and lists every cached route as gated or not.
- `test/unit/source-rules/gated-routes.spec.ts` fails a route that reads a gated Django path without the call.
- The sign-in and account paths are handled by `server/middleware/1.customer-accounts.ts`.

## Calling Django (`server/utils/backendFetch.ts`)

Every call goes through `useBackendFetch(event)`, or `backendFetchFor({ tenantHost, locale })` in a cached
function. There is no global `$fetch` on the server, and nothing patches one.

- It adds `X-Forwarded-Proto`, `X-Forwarded-Host` (the store), `X-Language`, the visitor's identity and the
  correlation id, on Django origins only (`isInternalBackendUrl`).
- It adds `X-Internal-Token` (`storefrontProofHeaders`, over anything the caller set) and follows no redirect,
  which would take the headers with it.
- The two `proxyRequest` upload routes add both themselves and pass `UPLOAD_FETCH_OPTIONS`. No other code names
  the header or takes the secret (`test/unit/source-rules/django-calls-prove-the-server.spec.ts`).

### Time limits (`server/utils/djangoLimits.ts`)

| Call | Limit |
|---|---|
| A `GET`, its one retry included (dropped connection or quick 5xx) | `READ_LIMIT_MS` |
| A write. It is never repeated, because Django finishes an order nobody waits for | `WRITE_LIMIT_MS` |
| Django may ask the courier (label, checkout quote, delivery prices) | `COURIER_READ_LIMIT_MS` |
| The `GET` that settles a payment (`/checkout/viva-return`) | `WRITE_LIMIT_MS` |
| A file Django makes (data export, specimen receipt) | `FILE_READ_LIMIT_MS` |
| A write nobody waits for (a view count) | `COUNT_LIMIT_MS` |

- A call that is not a plain read or write passes its own `timeout`. A new route whose Django view calls a
  provider does too, and gets a row in `test/unit/server/api/django-times.spec.ts`.
- A timed-out call is logged as `action: 'django:timeout'` and fails with 504. Nothing asks for it again.
- A 504 says nothing about what Django did, so no text may call it a failure (`.claude/rules/errors-and-forms.md`).
- Test: `test/browser/hangingDjango.spec.ts`, on the production build.

## Request helpers

| File | Use |
|---|---|
| `server/utils/auth.ts` | `createHeaders(event, ...)` sets the session, access and store headers. `processAllAuthSession(event, ...)` stores tokens. Each helper takes the request |
| `server/utils/tenantHost.ts` | `requestTenantHost(event)`, the request's store (`multi-tenant.md`) |
| `server/utils/cartSession.ts` | `useCartSession(event)`: the cart id in its own `cart-id` cookie (HttpOnly, 30 days), never in the shopper's session. `getCartHeaders` names the store as `createHeaders` does |
| `server/utils/api.ts` | `readEveryRecord` reads a whole Django list, `createCachedFetcher` caches it |
| `server/utils/allAuthHandler.ts` | `defineAllAuthHandler`, which strips tokens |
| `server/utils/oauth.ts` | The Google and Facebook OAuth routes' helpers |
| `server/utils/paymentLanguage.ts` | Viva returns everyone to `/checkout/viva-return`. A route that opens a Viva page calls `rememberPaymentLanguage`, and the return redirects through `inPaymentLanguage`. Stripe needs none of this |

- `readEveryRecord` keeps only what `keep` returns of each record, because whole records are large. Add a field to
  `keep` when the caller starts to use it. A list past `SITEMAP_MAX_ADDRESSES` is logged and thrown, never cut.
- In the app, `callAuthChangeHook` (`app/utils/auth.ts`) is the only way to raise `auth:change`.
- A guest's order calls need `?uuid=`, which Django's permission checks. Routes under
  `server/api/orders/[id]/` forward it.

## Server code and Nuxt 5

Nuxt 5 runs Nitro v3, which has no server auto-imports and no global `$fetch`. The server is already written for
that.

- Routes and middleware import from `nuxt/server`: `defineEventHandler`, `getValidatedQuery`,
  `readValidatedBody`, `createError` (`status`, `statusText`), `sendRedirect` (which returns the body),
  `getRouterParam(s)` with `{ decode: true }`, and `useRuntimeConfig()` with no event.
- Use web APIs on the event: `event.url`, `event.req.method`, `event.req.formData()`, `event.res.headers`.
- Nitro-only APIs come from `nitropack/runtime`: `defineNitroPlugin`, `defineCachedFunction`, `useStorage`,
  `useEvent`. Plugins use h3's helpers on the h3 event their hooks get.
- `event.context.log` is evlog's wide-event logger. evlog's `useLogger` is typed on h3's event only.
- h3 handlers remain only where a module or h3 requires them: the OAuth routes, the RSS feed, the manifest,
  `handlers/custom-page.ts`, `1.device-class.ts` and `1.tenant-epoch.ts` (they write a request header for
  `varies`), and `contact/attachment.post.ts` (`proxyRequest`).
- `test/unit/source-rules/server-imports-are-explicit.spec.ts` fails an h3 or Nitro name used without an import.

## Cached routes

Use `defineCachedRoute(handler, options)` (`server/utils/cachedRoute.ts`), Nitro's cache around a `nuxt/server`
handler.

- `getKey` gets h3's event: read the query with h3's `getQuery`, params with `nuxt/server`'s
  `getRouterParam(s)` and `{ decode: true }`, and the store and locale from the context (`tenantCacheKey`).
- `shouldBypassCache` gets the portable event, like the handler. A bypassed request neither reads nor writes the
  cache (`shipping/options.get.ts` skips it for a request that names a cart).
- To let ops evict one entry, use `shouldInvalidateCache` (`shipping/lockers/[provider].get.ts`, `?refresh=1`).
  It gets h3's event, and the request refills the entry. With `swr` it may still get the stale answer.
- A cached handler sees only the request headers its `varies` names, even on a bypass. With a custom `getKey`,
  `varies` does not key the entry.
- An answer that says until when it holds names those moments in `validUntil`. The entry is then never served stale
  and never outlives one.

## Other routes

- `server/routes/auth/google.get.ts` and `facebook.get.ts`: OAuth callbacks. Tokens go into the sealed session,
  never into the URL. `server/api/auth/oauth-params.get.ts` reads them once and clears them.
- `server/routes/checkout/viva-return.get.ts`: turns Viva's `t` / `s` into the order's success page. Only Django's
  400 or 404 says "no such payment" (as does a return with neither). Any other failure goes to
  `/checkout/checking`, because the shopper has paid.
- `server/routes/cart/claim.get.ts`: the link an agent-built cart hands the shopper.
- `server/api/meta-capi/view-content.post.ts` and `server/utils/metaCapi.ts`: Meta's Conversions API beside the
  pixel. `adConsentHeaders` goes on the requests that make an account (`auth/email/verify`,
  `auth/provider/token`). `browseEventHeaders` goes on product views and cart adds.
