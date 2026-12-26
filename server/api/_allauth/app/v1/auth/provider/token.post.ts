import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthProviderTokenBody)
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/provider/token`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...adConsentHeaders(event), ...referralHeaders(event), ...marketingOptOutHeaders(event) },
    })
    const tokenResponse = await parseDataAs(response, zPostAllauthAppV1AuthProviderTokenResponse)
    await processAllAuthSession(event, tokenResponse)
    return tokenResponse
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
