import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * The editor's What's new button: Django's `GET whats-new/summary`,
 * `{ unread, url }`, the number of entries this staff member has not read
 * and the store admin's What's new page on this store's host. The count is
 * the caller's own, so it is staff only (`requireBuilderStaff`, whose
 * session token Django accepts on this route) and never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/whats-new/summary`, { method: 'GET', headers })
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zGetWhatsNewSummaryResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
