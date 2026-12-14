import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * What a guest's order can still be withdrawn from, opened by its number
 * and the email it was placed with. No session is sent: an account's order
 * never opens this way.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zLookupOrderWithdrawalBody)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/order/withdrawal/lookup`, {
      method: 'POST',
      body,
      headers: createHeaders(event),
    })
    return await parseDataAs(response, zLookupOrderWithdrawalResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
