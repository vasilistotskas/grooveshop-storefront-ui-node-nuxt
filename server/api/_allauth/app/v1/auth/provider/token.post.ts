import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthProviderTokenBody)
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/provider/token`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...adConsentHeaders(event), ...referralHeaders(event), ...marketingOptOutHeaders(event) },
    })
    return await parse(response, zPostAllauthAppV1AuthProviderTokenResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
