import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Buy a gift card: Django creates the purchase row and starts the payment
 * with the provider asked for: a Stripe PaymentIntent (its client secret
 * comes back) or a Viva Wallet checkout (its redirect URL comes back). The
 * card itself is minted by the payment webhook — never here.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'giftCards')
  const config = useRuntimeConfig()
  const accessToken = await getAllAuthAccessToken(event)

  try {
    const body = await readValidatedBody(event, zPurchaseGiftCardBody)

    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/giftcard/purchase`,
      {
        method: 'POST',
        headers: {
          ...(accessToken && {
            Authorization: `Bearer ${accessToken}`,
          }),
        },
        body,
      },
    )

    const purchase = await parseDataAs(response, zPurchaseGiftCardResponse)
    rememberPaymentLanguage(event, purchase.provider)
    return purchase
  }
  catch (error) {
    return handleError(event, error)
  }
})
