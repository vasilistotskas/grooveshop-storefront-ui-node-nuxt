import { describe, expect, it } from 'vitest'
import { markDegradedRender } from '~~/shared/utils/degradedRender'

describe('markDegradedRender', () => {
  // Nuxt reads the response's status back while it renders: a status written
  // here became the status of an error page.
  it('records the fallback and leaves the response alone', () => {
    const event = { context: {} as { degradedRender?: { status?: number } }, node: { res: { statusCode: 200 } } }

    markDegradedRender(event)

    expect(event.context.degradedRender).toEqual({})
    expect(event.node.res.statusCode).toBe(200)
  })

  it('keeps what the first mark holds when a second failure marks the same render', () => {
    const event = { context: { degradedRender: { status: 200 } } }

    markDegradedRender(event)

    expect(event.context.degradedRender).toEqual({ status: 200 })
  })
})
