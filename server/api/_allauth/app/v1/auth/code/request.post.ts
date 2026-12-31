import { z } from 'zod'
import { readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const validatedBody = await readValidatedBody(event, zPostAllauthAppV1AuthCodeRequestBody)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/auth/code/request`, {
      body: validatedBody,
      method: 'POST',
      headers,
    })
    // The document gives this operation no 2xx: allauth answers 400 or the
    // 401 below.
    return await parse(response, z.unknown())
  }
  catch (error) {
    // allauth signals "code emailed, now confirm it" as a 401 with a pending
    // login_by_code flow. Forward that payload so the client can advance to
    // the confirm step; genuine errors still throw.
    return await forwardAllAuthFlow(event, error)
  }
})
