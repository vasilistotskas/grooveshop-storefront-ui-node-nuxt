import { describe, expect, it } from 'vitest'
import handler from '~~/server/api/cart/checkout-reminder.get'
import { backend, callRoute } from '~~/test/helpers/nitro'

/**
 * GET /api/cart/checkout-reminder: whether the store sends checkout
 * reminders now, so a guest's checkout shows the box that asks for them.
 */

const ask = () => callRoute(handler, { route: '/api/cart/checkout-reminder', url: '/api/cart/checkout-reminder' })

describe('GET /api/cart/checkout-reminder', () => {
  it.each([true, false])('answers what Django says: %s', async (available) => {
    backend.reply({ available })

    const response = await ask()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ available })
    expect(backend.lastRequest.path).toBe('http://backend.test/api/v1/cart/checkout-reminder')
    expect(backend.lastRequest.method).toBe('GET')
  })

  it('answers 422 for an answer that breaks the contract', async () => {
    backend.reply({})

    const response = await ask()

    expect(response.status).toBe(422)
  })
})
