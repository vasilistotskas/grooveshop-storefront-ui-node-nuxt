import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Check a gift card's balance and redeemability.
 *
 * The code IS the bearer secret — Django throttles this endpoint
 * tightly, so surface its 400/429 bodies verbatim.
 *
 * The request names the visitor's cart (`getCartIdentityHeaders`): what the
 * cart's own unpaid order holds of the card counts as available to it, as it
 * does for the checkout that would replace that order.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()

  try {
    const body = await readValidatedBody(event, zCheckGiftCardBody)

    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/giftcard/check`,
      {
        method: 'POST',
        body,
        headers: await getCartIdentityHeaders(event),
      },
    )

    return await parseDataAs(response, zCheckGiftCardResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
