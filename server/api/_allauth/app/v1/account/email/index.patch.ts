import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPatchAllauthAppV1AccountEmailBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/account/email`, {
      body: validatedBody,
      method: 'PATCH',
      headers,
    })
    const addresses = await parseDataAs(response, zPatchAllauthAppV1AccountEmailResponse)
    // A new primary address is a new email: Django ends the account's tokens
    // and answers this session with a new one.
    await processAllAuthSession(event, { status: addresses.status, meta: addresses.meta })
    return addresses
  }
  catch (error) {
    // Account-management 4xx payloads (wrong password, duplicate email,
    // bad TOTP code, …) must reach the client toast layer — thrown
    // createError({data}) is sent in a second, nested shape in production (data.data). Same forward
    // contract as the auth flow routes.
    return await forwardAllAuthFlow(event, error)
  }
})
