import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Send a withdrawal statement. A guest names the order by number and email;
 * a signed-in owner's token is forwarded and no email is needed.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const accessToken = await getAllAuthAccessToken(event)
  try {
    const body = await readValidatedBody(event, zCreateOrderWithdrawalBody)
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
