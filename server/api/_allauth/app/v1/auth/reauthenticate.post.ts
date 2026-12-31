import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthReauthenticateBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/reauthenticate`, {
      body: validatedBody,
      method: 'POST',
      headers,
    })
    return await parse(response, zPostAllauthAppV1AuthReauthenticateResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
