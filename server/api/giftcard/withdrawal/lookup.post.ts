import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * What a gift card purchase can still be withdrawn from, opened by its number
 * and the email it was bought with, with no session sent, or, with no email,
 * by the signed-in buyer, whose session is then required (as for a
 * statement, `index.post.ts`). Behind no store feature: the right to withdraw
 * outlives the store's selling of gift cards.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zLookupGiftCardWithdrawalBody)
    const accessToken = body.email ? undefined : await requireAllAuthAccessToken(event)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/giftcard/withdrawal/lookup`, {
      method: 'POST',
      body,
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zLookupGiftCardWithdrawalResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
