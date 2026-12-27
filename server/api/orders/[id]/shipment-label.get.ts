import * as z from 'zod'
import { createError, defineEventHandler, useRuntimeConfig } from 'nuxt/server'

const zShipmentLabelPath = z.object({
  // Order IDs are unsigned integers — reject negative values that
  // would 404 against Django anyway and just produce noise in logs.
  id: z.union([
    z.string().regex(/^\d+$/),
    z.int().nonnegative(),
  ]),
})

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)
  try {
    const params = await parseRouterParams(event, zShipmentLabelPath)

    // Use ``arrayBuffer`` rather than ``blob``: Nitro's default
    // response handler JSON-stringifies a returned ``Blob`` (it has
    // no built-in serialiser for the platform Blob type), so the
    // customer ends up with ``[object Blob]`` instead of a PDF.
    // Convert to ``Buffer`` and let Nitro send raw binary with the
    // Content-Type we set explicitly.
    const response = await useBackendFetch(event).raw<ArrayBuffer, 'arrayBuffer'>(
      `${config.apiBaseUrl}/order/${params.id}/shipment_label`,
      {
        method: 'GET',
        headers: createHeaders(event, null, accessToken),
        responseType: 'arrayBuffer',
        timeout: COURIER_READ_LIMIT_MS,
      },
    )

    event.res.headers.set('Content-Type', 'application/pdf')
    event.res.headers.set('Content-Disposition', `attachment; filename="shipping-label-${params.id}.pdf"`)

    if (!response._data) {
      throw createError({ status: 502, statusText: 'Empty PDF body from upstream' })
    }
    return Buffer.from(response._data)
  }
  catch (error) {
    return handleError(event, error)
  }
})
