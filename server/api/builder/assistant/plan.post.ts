import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * Has the assistant read a design (pictures of a page, an HTML file) into a
 * page's plan: the agent gateway's `POST /builder/assistant/plan`, whose
 * answer goes to the browser as `assistant.post.ts` hands its own on: a `plan`
 * event for the person to confirm, or a refusal. Nothing is written.
 *
 * The body carries the pictures, so its cap is the gateway's for this
 * endpoint, enforced on the bytes received. The design is in no log and in no
 * refusal: what a failed check answers names the field, never its value.
 *
 * Staff only, never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const parsed = ZodBuilderAssistantPlanRequest.safeParse(await readCappedJson(event, BUILDER_REFERENCE_CAPS.bodyBytes))
    if (!parsed.success) throw requestValidationError(parsed.error.issues)
    return await callGatewayAssistant({
      path: '/builder/assistant/plan',
      baseUrl: config.agentGatewayUrl,
      host: requestTenantHost(event),
      headers,
      body: JSON.stringify(parsed.data),
      signal: event.req.signal,
    })
  }
  catch (error) {
    return handleError(event, error)
  }
})
