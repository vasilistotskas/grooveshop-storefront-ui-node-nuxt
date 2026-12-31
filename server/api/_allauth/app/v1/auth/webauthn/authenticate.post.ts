import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthWebauthnAuthenticateBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/webauthn/authenticate`, {
      body: validatedBody,
      method: 'POST',
      headers,
    })
    return await parse(response, zPostAllauthAppV1AuthWebauthnAuthenticateResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
