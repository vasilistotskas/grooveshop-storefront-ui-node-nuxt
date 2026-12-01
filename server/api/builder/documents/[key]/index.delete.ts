import { defineEventHandler, getRequestHeader, setResponseStatus, useRuntimeConfig } from 'nuxt/server'

/**
 * Deletes one of the store's own pages (`page:<slug>`): Django's `DELETE
 * builder/documents/<key>` against the revision the editor holds
 * (`If-Match`). A released page leaves the store with a new release in the
 * same transaction. Django's refusals come back as they are: 400
 * `invalid_document` with the issue `page_in_use` (another released document
 * links to it) or `not_a_page`, 409 `revision_conflict` (someone saved in
 * between).
 *
 * Staff only (Django lets ADMIN and OWNER delete), never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const { key } = await parseRouterParams(event, ZodBuilderPageDocumentParams)
    const revision = ZodBuilderRevisionHeaders.safeParse({ 'if-match': getRequestHeader(event, 'if-match') })
    if (!revision.success) throw requestValidationError(revision.error.issues)
    await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/documents/${encodeURIComponent(key)}`,
      { method: 'DELETE', headers: { ...headers, 'If-Match': revision.data['if-match'] } },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    setResponseStatus(event, 204)
    return null
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
