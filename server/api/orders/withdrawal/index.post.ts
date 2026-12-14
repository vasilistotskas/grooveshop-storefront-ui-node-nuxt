import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Send a withdrawal statement. A guest names the order by number and email
 * and sends no session; a signed-in owner sends no email, so the session is
 * required: one that ended answers 401, the sign-in path, not Django's 400
 * for a missing email.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, zCreateOrderWithdrawalBody)
    const accessToken = body.email ? undefined : await requireAllAuthAccessToken(event)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/order/withdrawal`, {
      method: 'POST',
      body,
      headers: createHeaders(event, null, accessToken),
    })
    return await parseDataAs(response, zCreateOrderWithdrawalResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
