import { describe, expect, it, vi } from 'vitest'
import { readCappedJson } from '~~/server/utils/readCappedJson'
import type { RequestEvent } from 'nuxt/server'

const CAP = 1000

/** What the util reads of an event: its request. */
const eventWith = (req: Request) => ({ req }) as unknown as RequestEvent

/** A request whose body arrives in `count` chunks of `size` bytes, counting how many were asked for. */
function chunked(count: number, size: number, headers: Record<string, string> = {}) {
  const pulled = { chunks: 0 }
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (pulled.chunks >= count) {
        controller.close()
        return
      }
      pulled.chunks++
      controller.enqueue(new TextEncoder().encode('x'.repeat(size)))
    },
  })
  return { event: eventWith(new Request('http://shop.test/x', { method: 'POST', body, headers, duplex: 'half' } as RequestInit)), pulled }
}

describe('readCappedJson', () => {
  it('reads a JSON body under the cap', async () => {
    const event = eventWith(new Request('http://shop.test/x', { method: 'POST', body: '{"a":1}' }))

    await expect(readCappedJson(event, CAP)).resolves.toEqual({ a: 1 })
  })

  it('stops pulling the body once the cap is passed, whatever the header says, and answers 413', async () => {
    const { event, pulled } = chunked(1000, 100, { 'content-length': '10' })

    await expect(readCappedJson(event, CAP)).rejects.toMatchObject({ statusCode: 413 })
    // 1000 bytes fit; the eleventh chunk crosses the cap. The stream's own read-ahead is a chunk or two, never the whole body.
    expect(pulled.chunks).toBeLessThan(15)
  })

  it('refuses a declared length over the cap without reading anything', async () => {
    const { event } = chunked(3, 10, { 'content-length': String(CAP + 1) })
    const opened = vi.spyOn(event.req.body!, 'getReader')

    await expect(readCappedJson(event, CAP)).rejects.toMatchObject({ statusCode: 413 })
    expect(opened).not.toHaveBeenCalled()
  })

  it('answers 400 for a body that is not JSON', async () => {
    const { event } = chunked(1, 5)

    await expect(readCappedJson(event, CAP)).rejects.toMatchObject({ statusCode: 400 })
  })
})
