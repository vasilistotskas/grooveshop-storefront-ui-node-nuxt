import { defineEventHandler, getRequestHeader, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

/**
 * Replaces the store's brand guide (`PUT builder/brand-guide`). `If-Match` is
 * the revision the edit was made against (`0` when creating the guide for the
 * first time). Django's 409 `revision_conflict`, 400 per-field validation
 * errors and 403 permission refusals come back verbatim for the panel to act
 * on.
 *
 * Staff only (ADMIN / OWNER on Django), never cached.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  try {
    const { headers } = await requireBuilderStaff(event)
    const revision = ZodBuilderRevisionHeaders.safeParse({ 'if-match': getRequestHeader(event, 'if-match') })
    if (!revision.success) throw requestValidationError(revision.error.issues)
    const body = await readValidatedBody(event, zApiV1BuilderBrandGuideUpdateBody)
    const response = await useBackendFetch(event)(
      `${config.apiBaseUrl}/builder/brand-guide`,
      { method: 'PUT', headers: { ...headers, 'If-Match': revision.data['if-match'] }, body },
    )
    event.res.headers.set('Cache-Control', 'private, no-store')
    return await parseDataAs(response, zApiV1BuilderBrandGuideUpdateResponse)
  }
  catch (error) {
    event.res.headers.set('Cache-Control', 'private, no-store')
    return handleError(event, error)
  }
})
