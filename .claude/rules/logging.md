---
paths:
  - "server/**"
  - "app/plugins/error-reporting.client.ts"
  - "app/plugins/web-vitals.client.ts"
  - "app/utils/clientErrors.ts"
  - "app/utils/inpReport.ts"
---

# Logging (evlog)

Loads when you touch server code or the browser's error and INP reporting. It says how to log, what reaches the
log line and what must never be logged. Logs come from the `evlog/nuxt` module; there is no `log.ts`.

## Write a log line

`log` is auto-imported on the client and in Nitro, but not in `i18n/`. Use it instead of `console.*`, which
ESLint refuses outside `scripts/` (`no-console`).

- Simple: `log.info('tag', 'message')`. A further argument is formatted into the message text, not kept as a
  field.
- With context, use the object form: `log.info({ tag: 'tag', message: 'message', ...context })` or
  `log.error({ action: 'name', error })`.

## Request events

Every request makes one event when it ends, page renders and `_payload.json` included. The assets a page pulls,
the `/api/_alive` probe and `/__nuxt_error` are excluded (`evlog.exclude`, `nuxt.config.ts`). Production sampling
decides which events are kept.

- Add fields with `event.context.log?.set({ key: value })` in routes and middleware. `useLogger(event)` is
  typed on h3's event, so `nuxt/server` code reads the context.
- A field reaches the line only if it is set before the event is printed. Middleware already sets `tenantSchema`
  and `tenantName` (`0.tenant.ts`), the user id (`2.evlog-auth.ts`) and `client` (`2.evlog-client.ts`: browser
  and major version, OS name, `deviceClass`, `bot`, `country`, `cacheWarm`, `edgeDeviceClass`).
- Never add an `evlog:enrich` hook for a server event. It runs after the line is printed and only feeds drains,
  and there is no drain. Do not switch to `silent` plus an `evlog:drain` hook either: only request events reach
  it, so every other `log.*` line, errors included, would vanish.
- Never log the raw User-Agent or an OS version.
- Sampling is production only (`$production.evlog.sampling`, `nuxt.config.ts`).
- In VictoriaLogs a request event's path is usually its `_msg`, not a `log.path` field.

## Levels

evlog logs every errored request as `error`, which would bury real faults under 404s and 401s.
`server/plugins/evlog-client-error-level.ts` lowers a 4xx to `warn` (`errorLevel`,
`server/utils/httpStatus.ts`). A 5xx stays `error`, and so does a response that fails its own schema. The
`keep: [{ status: 400 }]` sampling rule keeps the 4xx visible.

## Browser events

Browser `log.*` calls go to `/api/_evlog/ingest`, where evlog redacts, samples and enriches them before it
prints. `server/plugins/evlog-client-context.ts` adds the store and `client` in an `evlog:enrich` hook, which
does reach the line here. `sampling.rates` applies to them as to server events.

### Automatic error reports

`app/plugins/error-reporting.client.ts` and `app/utils/clientErrors.ts` send every uncaught error:
`vue:error`, `app:error`, `app:chunkError`, `window` errors and unhandled rejections. Each is sent once per
page load, at most 20 distinct ones. It goes out as plain, bounded data,
`{ action: 'client:<source>', error: { name, message, stack, status?, statusText?, requestId? } }`, with query
strings and fragments removed from every URL.

A store call site's own `log.error({ action, error })` is fine too: evlog serialises the nested `Error`, with
its status and response body.

| Case | Level |
|---|---|
| A chunk that would not download (`isChunkLoadError`) | `warn` |
| A `fetch` with no response (`isNoResponseError`) | `warn` |
| The app's start broken by the visitor's connection, and the `app:error`s that follow | `warn` |
| A page turned the visitor away (link to something gone) | `warn` |
| A browser with no import maps (Safari before 16.4), flagged `unsupportedBrowser` | `warn` |
| Browser noise (`ResizeObserver` loop, "Java object is gone") | not sent |
| Anything else | `error`, which alerts (`GrooveShopLoggedErrors`) |

- The chunk and no-response patterns are in `shared/utils/connectionFailure.ts`. The ingest applies them to
  every other browser event too (`warnOnConnectionFailure`), so no call site classifies errors.
- A report after a failed start carries the first error as `startupError`.
- A failed chunk stops at `useChunkFailureBoundary` (`app.vue`), so the part keeps the server's markup.
- Keep the import map on: a build target that lists Safari before 16.4 would make Nuxt drop it.

## What must not reach a log

A failed `$api` call carries Django's body in `error.data`, and a field error can echo what the customer
typed. `server/utils/clientEventRedaction.ts` (called from `evlog-client-context.ts`, which every browser
event passes) keeps an allowlist of that body and replaces every other value with `<redacted:body>`. It keeps:

- field names;
- `code`, `reason`, `type`, `param` holding an identifier;
- `status`, `statusCode`, `statusText`.

Never replace the allowlist with a deny list.

In production evlog also masks every event, server and browser alike, because `redact` is left unset: e-mail and
IPv4 addresses, phone numbers, card numbers, IBANs, JWTs, bearer tokens, and values under keys that end in
`password`, `passwd`, `secret` or `token`. It knows no names, postal addresses or other typed text, so still
pick safe fields at the call site.

Response headers are not part of the event, so a site that needs the request id adds
`requestId: requestIdOf(error)` (`shared/utils/error.ts`), as `Product/Review.vue` does.

## The request id

`0.request-id.ts` sets `x-request-id` on every `/api` response, errors included. It is evlog's `requestId`,
which Django gets as `X-Correlation-ID`. Never set it on a rendered page: pages are replayed from caches to
many visitors. A cached API handler replays its own inner headers, so each visitor gets their own id
(`test/e2e/requestId.ts`).

## Slow interactions (INP)

`app/plugins/web-vitals.client.ts` sends one `warn` event, `{ action: 'client:inp', inp }`, when a page with an
INP that is not good (over 200 ms) is hidden. It does not run in the page editor. It holds the target selector,
the route name (never a path), the phases and the longest script. Query it with `action:client:inp`.

`redactClientInpReport` rebuilds `inp` field by field. Add a field to `shared/types/inpReport.ts`,
`buildInpReport` (`app/utils/inpReport.ts`) and the redactor, or it is dropped.
