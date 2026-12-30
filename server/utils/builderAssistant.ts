import { request as httpRequest } from 'node:http'
import type { IncomingMessage } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { PassThrough, Readable } from 'node:stream'
import { createError } from 'nuxt/server'

/** What one of the gateway's editor endpoints is called with. */
export interface GatewayAssistantCall {
  /** The endpoint: a turn of the conversation, or a design read into a page's plan. */
  path: '/builder/assistant' | '/builder/assistant/plan'
  /** The gateway's in-cluster base URL (`runtimeConfig.agentGatewayUrl`). */
  baseUrl: string
  /** The store's host: the gateway resolves the store from the real `Host` header only. */
  host: string
  /** `Authorization: StaffBearer <token>`, from `requireBuilderStaff`. */
  headers: Record<string, string>
  /** The request body, already validated and serialised. */
  body: string
  /** Aborts the upstream request: the browser went away. */
  signal: AbortSignal
}

/** The most of a gateway fault's body that is read to see whether it is the documented one. */
const FAULT_BODY_MAX_BYTES = 4096

/**
 * The gateway's one documented 5xx body, `{ error, code: 'unavailable' }`
 * (Redis or Django could not be asked), as text; `undefined` for any other,
 * whose body is dropped: it can carry a dependency's diagnostics.
 */
async function documentedFault(answer: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = []
  let size = 0
  try {
    for await (const chunk of answer as AsyncIterable<Buffer>) {
      size += chunk.length
      if (size > FAULT_BODY_MAX_BYTES) {
        answer.destroy()
        return undefined
      }
      chunks.push(chunk)
    }
    const text = Buffer.concat(chunks).toString('utf8')
    return ZodBuilderAssistantUnavailable.safeParse(JSON.parse(text)).success ? text : undefined
  }
  catch {
    // A body cut off or not JSON is no documented fault: it is dropped like any other.
    return undefined
  }
}

/**
 * The answer's bytes until it ends or the browser goes away, which is no
 * fault: the stream just ends, and nothing is logged. One the gateway cuts
 * off is.
 */
function untilLeft(answer: IncomingMessage, signal: AbortSignal): Readable {
  const bytes = new PassThrough()
  answer.on('error', error => signal.aborted ? bytes.end() : bytes.destroy(error))
  // No longer read: the gateway's request ends with it.
  bytes.on('close', () => answer.destroy())
  return answer.pipe(bytes)
}

/**
 * Calls one of the agent gateway's editor endpoints and answers its reply
 * as it comes: status, `Content-Type` and body, the SSE stream unbuffered.
 *
 * `node:http(s)` rather than `fetch`: the gateway names the store by the
 * request's `Host`, and `fetch` cannot set it. A 5xx never forwards its body
 * (it can carry a dependency's diagnostics), like every other proxied
 * upstream, except its documented 503 `unavailable`; a 4xx is the gateway's JSON refusal (`{ error, code }`) and goes
 * through. Closing the answer's stream (the browser went away) or aborting
 * `signal` destroys the upstream request, which cancels the model call.
 */
export function callGatewayAssistant(call: GatewayAssistantCall): Promise<Response> {
  const url = new URL(call.path, call.baseUrl)
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest
  return new Promise<Response>((resolve, reject) => {
    const upstream = send(url, {
      method: 'POST',
      headers: {
        ...call.headers,
        'Host': call.host,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(call.body),
        'Accept': 'text/event-stream, application/json',
      },
      signal: call.signal,
    }, (answer: IncomingMessage) => {
      const status = answer.statusCode ?? 502
      if (status >= 500) {
        void documentedFault(answer).then((body) => {
          if (body === undefined) reject(createError({ status, statusText: 'Assistant unavailable' }))
          else resolve(new Response(body, { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } }))
        })
        return
      }
      const headers = new Headers({
        'Content-Type': answer.headers['content-type'] ?? 'application/json',
        'Cache-Control': 'private, no-store, no-transform',
        // The stream is read as it is written, whatever sits between the pod and the browser.
        'X-Accel-Buffering': 'no',
      })
      const retryAfter = answer.headers['retry-after']
      if (typeof retryAfter === 'string') headers.set('Retry-After', retryAfter)
      resolve(new Response(Readable.toWeb(untilLeft(answer, call.signal)) as ReadableStream<Uint8Array>, { status, headers }))
    })
    upstream.on('error', (error) => {
      reject(call.signal.aborted ? error : createError({ status: 502, statusText: 'Assistant unreachable', cause: error }))
    })
    upstream.end(call.body)
  })
}
