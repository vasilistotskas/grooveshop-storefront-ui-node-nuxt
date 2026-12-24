import * as z from 'zod'
import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/** `forCart` is the storefront's own: which balance is asked, never sent to Django. */
const zCheckBody = zCheckGiftCardBody.extend({ forCart: z.boolean().default(false) })

/**
 * Check a gift card's balance and redeemability.
 *
 * The code IS the bearer secret — Django throttles this endpoint
 * tightly, so surface its 400/429 bodies verbatim.
 *
 * The answer is what is left on the card. The checkout asks for something
 * else (`forCart`): what the card can pay for the visitor's cart. That request
 * names the cart (`getCartIdentityHeaders`), and what the cart's own unpaid
 * order holds of the card then counts as available, as it does for the
 * checkout that would replace that order.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'giftCards')
  const config = useRuntimeConfig()

  try {
    const { forCart, ...body } = await readValidatedBody(event, zCheckBody)

    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/giftcard/check`,
      {
        method: 'POST',
        body,
        headers: forCart ? await getCartIdentityHeaders(event) : undefined,
      },
    )

    return await parseDataAs(response, zCheckGiftCardResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
