import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * What the editor's AI assistant can do in this store, as this person sees
 * it: Django's `GET builder/assistant`, `{ available, settingsUrl, budget:
 * { exhausted, resetsAt } }`. `settingsUrl` is the store admin page of the AI
 * profile and budget, given only to a role that may change them. The panel
 * shows its no-profile and budget states from it before anyone asks; the
 * gateway checks both again on every ask.
 *
 * Staff only, never cached: the answer is the caller's, by their role.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/builder/assistant`, { method: 'GET', headers })
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderAssistantRetrieveResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
