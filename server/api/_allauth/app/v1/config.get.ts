import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event, parse) => {
  // During Nitro prerendering the external API may be unreachable
  // (e.g. Cloudflare managed challenge blocks CI runners).
  // Return a minimal response — the client will fetch the real config on
  // hydration.
  //
  // import.meta.prerender, not the x-nitro-prerender header: the header
  // is client-supplied, so any visitor could send it and be handed an
  // empty auth config.
  if (import.meta.prerender) {
    return { status: 200 as const, data: {} }
  }

  const config = useRuntimeConfig()
  try {
    const headers = await getAllAuthHeaders(event)
    const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/config`, {
      method: 'GET',
      headers,
    })
    return await parse(response, zGetAllauthAppV1ConfigResponse)
  }
  catch (error) {
    // Config is public data. If allauth knows the session no more (410), end
    // it, unless it was only just replaced, and retry without auth: the config
    // must always load.
    if (isAllAuthError(error) && error.data?.status === 410) {
      log.info('auth', 'Config: allauth knows the session no more (410), retrying without auth')
      await endRefusedSession(event)
      const headers = createHeaders(event)
      try {
        const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/config`, {
          method: 'GET',
          headers,
        })
        return await parse(response, zGetAllauthAppV1ConfigResponse)
      }
      catch (retryError) {
        return await handleAllAuthError(event, retryError)
      }
    }
    await handleAllAuthError(event, error)
  }
})
