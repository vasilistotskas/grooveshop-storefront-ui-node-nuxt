import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthProviderSignupBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/provider/signup`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...referralHeaders(event), ...marketingOptOutHeaders(event, validatedBody.marketing_opt_out) },
    })
    return await parse(response, zPostAllauthAppV1AuthProviderSignupResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
