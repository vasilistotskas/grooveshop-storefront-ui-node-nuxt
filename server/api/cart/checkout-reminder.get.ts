import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Whether the store sends checkout reminders now, so the checkout shows a
 * guest the box that asks for them. Not cached: the store switches the
 * reminders in its settings, and only a guest's checkout asks.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/cart/checkout-reminder`, {
      method: 'GET',
      headers: createHeaders(event),
    })
    return await parseDataAs(response, zGetCheckoutReminderAvailabilityResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
