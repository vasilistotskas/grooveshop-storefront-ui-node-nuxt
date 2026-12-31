import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPutAllauthAppV1AuthWebauthnSignupBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/webauthn/signup`, {
      body: validatedBody,
      method: 'PUT',
      headers,
    })
    return await parse(response, zPutAllauthAppV1AuthWebauthnSignupResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
