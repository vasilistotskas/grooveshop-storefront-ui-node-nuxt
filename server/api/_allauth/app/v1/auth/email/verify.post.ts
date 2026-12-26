import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthEmailVerifyBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/email/verify`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...adConsentHeaders(event), ...referralHeaders(event) },
    })
    const verifyEmailResponse = await parseDataAs(response, zPostAllauthAppV1AuthEmailVerifyResponse)
    await processAllAuthSession(event, verifyEmailResponse)
    return verifyEmailResponse
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
