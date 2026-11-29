import { createError, defineEventHandler, getRequestHeader, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Asks the editor's AI assistant: the agent gateway's `POST /builder/assistant`,
 * whose answer (a `text/event-stream` of `delta`, `tool`, `proposal`, `ideas`,
 * `error` and `done` events, or a JSON refusal before it starts) goes to the
 * browser as it comes, unchanged. The browser never sees the staff token: the
 * gateway gets it as `Authorization: StaffBearer`, checks it with Django and
 * uses it for reads only. The gateway names the store by the request's `Host`
 * (`callGatewayAssistant`). When the browser goes away the upstream request is
 * destroyed, which ends the model call.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    if (!config.agentGatewayUrl) {
      throw createError({ status: 503, statusText: 'The assistant is not configured' })
    }
    const length = Number(getRequestHeader(event, 'content-length'))
    if (length > BUILDER_ASSISTANT_BODY_MAX_BYTES) {
      throw createError({ status: 413, statusText: 'The request is too large' })
    }
    const body = await readValidatedBody(event, ZodBuilderAssistantRequest)
    return await callGatewayAssistant({
      baseUrl: config.agentGatewayUrl,
      host: requestTenantHost(event),
      headers,
      body: JSON.stringify(body),
      signal: event.req.signal,
    })
  }
  catch (error) {
    return handleError(event, error)
  }
})
