import { FetchError } from 'ofetch'
import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'
import { ZodFormAnswerBody, ZodFormAnswersFull, ZodFormAnswerTaken } from '~~/shared/schemas/body/formAnswer'

/**
 * What a visitor sends with a form of a page (`PageSection/Element/Form`), to
 * Django, which checks it against the form as it was published and keeps it. A
 * customer who is signed in is recorded with it; anybody may send one, so a
 * session Django no longer takes (401, before it reads the answer) loses the
 * customer and never the answer.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const body = await readValidatedBody(event, ZodFormAnswerBody)
    const accessToken = await getAllAuthAccessToken(event)
    const send = (headers?: Record<string, string>) =>
      useBackendFetch(event)(`${config.apiBaseUrl}/forms/answers`, { method: 'POST', body, ...(headers && { headers }) })
    const response = accessToken
      ? await send({ Authorization: `Bearer ${accessToken}` }).catch((error: unknown) => {
          if (error instanceof FetchError && error.status === 401) return send()
          throw error
        })
      : await send()
    return await parseDataAs(response, ZodFormAnswerTaken)
  }
  catch (error) {
    // The store keeps as many answers as it may: the visitor is told so, and shown the contact page.
    return forwardUpstreamDocumentedError(event, error, ZodFormAnswersFull)
  }
})
