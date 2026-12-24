import { describe, expect, it } from 'vitest'
import { markDegradedRender } from '~~/shared/utils/degradedRender'

describe('markDegradedRender', () => {
  // Nuxt reads the response's status back while it renders: a status written
  // here became the status of an error page.
  it('records the fallback and leaves the response alone', () => {
    const event = { context: {} as { degradedRender?: boolean }, node: { res: { statusCode: 200 } } }

    markDegradedRender(event)
    markDegradedRender(event)

    expect(event.context.degradedRender).toBe(true)
    expect(event.node.res.statusCode).toBe(200)
  })
})
