import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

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
 * The body is read with its cap enforced on the bytes received
 * (`readCappedJson`), not on the length the request declares.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const parsed = ZodBuilderAssistantRequest.safeParse(await readCappedJson(event, BUILDER_ASSISTANT_BODY_MAX_BYTES))
    if (!parsed.success) throw requestValidationError(parsed.error.issues)
    const body = parsed.data
    return await callGatewayAssistant({
      path: '/builder/assistant',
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
