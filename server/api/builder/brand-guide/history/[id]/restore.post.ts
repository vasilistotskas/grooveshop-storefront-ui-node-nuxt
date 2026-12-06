import { defineEventHandler, getRequestHeader, useRuntimeConfig } from 'nuxt/server'

/**
 * Restores a historical brand guide snapshot as a new revision. `If-Match` is
 * the revision the restore is made against so a concurrent save is not
 * overwritten unseen (409 `revision_conflict`). Django re-validates the
 * snapshot against today's served languages and answers 400 if it no longer
 * validates.
 *
 * Staff only (ADMIN / OWNER on Django), never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const { id } = await parseRouterParams(event, ZodBuilderBrandGuideHistoryParams)
    const revision = ZodBuilderRevisionHeaders.safeParse({ 'if-match': getRequestHeader(event, 'if-match') })
    if (!revision.success) throw requestValidationError(revision.error.issues)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/brand-guide/history/${id}/restore`,
      { method: 'POST', headers: { ...headers, 'If-Match': revision.data['if-match'] } },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderBrandGuideHistoryRestoreCreateResponse)
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
