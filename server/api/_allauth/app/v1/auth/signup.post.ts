import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  const wideLog = event.context.log
  wideLog?.set({ auth: { method: 'signup' } })
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthSignupBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/signup`, {
      body: validatedBody,
      method: 'POST',
      headers: { ...headers, ...referralHeaders(event), ...marketingOptOutHeaders(event, validatedBody.marketing_opt_out) },
    })
    return await parse(response, zPostAllauthAppV1AuthSignupResponse)
  }
  catch (error) {
    return await forwardAllAuthFlow(event, error)
  }
})
