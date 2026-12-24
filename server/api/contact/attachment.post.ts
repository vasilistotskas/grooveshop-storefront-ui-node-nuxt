import { createError, defineEventHandler, getRequestHeader, proxyRequest } from 'h3'
import { useRuntimeConfig } from 'nuxt/server'

/**
 * Stream one contact-form attachment through to Django.
 *
 * The only route in this server that PROXIES instead of parsing,
 * forwarding and re-validating, and the reason is the payload: every
 * sibling route reads a small JSON body, hands it to `$fetch` and
 * parses the reply with Zod. Doing that here would pull the whole
 * file into this process's heap first — a handful of concurrent
 * uploads is then tens of megabytes of Nitro RSS for bytes it does
 * not even look at. `proxyRequest` with `streamRequest: true` passes
 * the request's own stream to undici (`duplex: 'half'`), so the file
 * flows through without ever being buffered.
 *
 * Consequences of that choice, stated rather than left to be found:
 *
 * * The body is NOT read here, deliberately. `readRawBody`/
 *   `readMultipartFormData` would consume the stream and defeat the
 *   whole point; h3's own `proxyRequest` only streams while nobody
 *   has touched the body.
 * * The reply is NOT parsed with Zod, because `sendProxy` pipes
 *   Django's response body straight to the client. Django's 400s
 *   therefore reach the browser verbatim, which is what `handleError`
 *   achieves for the other routes by hand. A 5xx body does not
 *   (`refuseUpstreamFault`). A store with attachments off is answered
 *   404 here (`requireStoreFeature`), and Django is not asked.
 * * The tenant headers are set explicitly. `useBackendFetch` cannot
 *   be used — `sendProxy` needs a real `fetch`, not an ofetch
 *   instance — so without these three Django would resolve the PUBLIC
 *   schema and file the upload in the wrong store (the N1 pattern in
 *   MULTI_TENANT_AUDIT.md).
 * * It is an h3 handler, not a `nuxt/server` one: `proxyRequest` is
 *   h3's, and under Nitro 2 the portable `event.req.body` is buffered,
 *   which is exactly what this route exists to avoid.
 *
 * The size check here bounds THIS hop, nothing more. It reads the
 * declared `Content-Length` — a claim, not a fact — and refuses
 * before opening a stream we know we do not want. Django re-derives
 * the true size from the bytes it actually writes and applies the
 * store's own (equal or tighter) limit, so a lying header buys
 * nothing; this only stops an obviously-too-large upload from
 * crossing the cluster first.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'contactAttachments')
  const config = useRuntimeConfig()

  const declared = Number(getRequestHeader(event, 'content-length') ?? 0)
  const ceiling = Number(config.contactAttachmentMaxBytes)
  if (declared > ceiling) {
    throw createError({
      status: 413,
      statusText: 'Payload Too Large',
    })
  }

  return await proxyRequest(
    event,
    `${config.apiBaseUrl}/contact/attachment`,
    {
      streamRequest: true,
      fetchOptions: { redirect: 'error' },
      headers: {
        ...storefrontProofHeaders(),
        // `SECURE_SSL_REDIRECT` would 301 an in-cluster request to the
        // public HTTPS URL, and a 301 loses the body.
        'X-Forwarded-Proto': 'https',
        'X-Forwarded-Host': requestTenantHost(event),
        'X-Language': requestLocale(event),
      },
      onResponse: (_event, response) => refuseUpstreamFault(response),
    },
  )
})
