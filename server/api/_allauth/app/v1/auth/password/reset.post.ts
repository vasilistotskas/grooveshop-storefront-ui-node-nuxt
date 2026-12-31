import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthPasswordResetBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/password/reset`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...referralHeaders(event) },
    })
    return await parse(response, zPostAllauthAppV1AuthPasswordResetResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
