import { createError } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'

/**
 * Reads a request's JSON body and refuses it once it passes `maxBytes`: 413,
 * counted on the bytes that actually arrive from the request's body stream,
 * whatever `Content-Length` says (absent on a chunked request, or lying low),
 * so a body of any size is never held: the read stops and the stream is
 * cancelled the moment the cap is passed. A declared length over the cap is
 * refused before a byte is read. A body that is not JSON is 400.
 */
export async function readCappedJson(event: RequestEvent, maxBytes: number): Promise<unknown> {
  const tooLarge = () => createError({ status: 413, statusText: 'The request is too large' })
  const declared = Number(event.req.headers.get('content-length'))
  if (declared > maxBytes) throw tooLarge()
  const chunks: Uint8Array[] = []
  let size = 0
  const reader = event.req.body?.getReader()
  while (reader) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      void reader.cancel().catch(() => undefined)
      throw tooLarge()
    }
    chunks.push(value)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  }
  catch {
    throw createError({ status: 400, statusText: 'Invalid JSON body' })
  }
}
