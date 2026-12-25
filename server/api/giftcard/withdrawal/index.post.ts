import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Send a withdrawal statement for a gift card purchase, which blocks the card
 * at once. A purchase made signed out is named by its number and email and
 * sends no session; the signed-in buyer sends no email, so the session is
 * required: one that ended answers 401, the sign-in path, not Django's 400
 * for a missing email. Behind no store feature, as the lookup.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zCreateGiftCardWithdrawalBody)
    const accessToken = body.email ? undefined : await requireAllAuthAccessToken(event)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/giftcard/withdrawal`, {
      method: 'POST',
      body,
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zCreateGiftCardWithdrawalResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
