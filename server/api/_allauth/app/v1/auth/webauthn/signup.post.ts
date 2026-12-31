import { z } from 'zod'
import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthWebauthnSignupBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/webauthn/signup`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...referralHeaders(event), ...marketingOptOutHeaders(event, validatedBody.marketing_opt_out) },
    })
    // The document gives this operation no 2xx: allauth answers the 401 of
    // the pending signup flow.
    return await parse(response, z.unknown())
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
