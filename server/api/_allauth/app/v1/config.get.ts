import { useRuntimeConfig } from 'nuxt/server'

export default defineAllAuthHandler(async (event) => {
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
    return await parseDataAs(response, zGetAllauthAppV1ConfigResponse)
  }
  catch (error) {
    // Config is public data. If the session token is expired (410), clear
    // the stale session and retry without auth — the config must always load.
    if (isAllAuthError(error) && error.data?.status === 410) {
      log.info('auth', 'Config: expired session (410), clearing and retrying without auth')
      await endUserSession(event, 'expired')
      const headers = createHeaders(event)
      try {
        const response = await useBackendFetch(event)(`${config.djangoUrl}/_allauth/app/v1/config`, {
          method: 'GET',
          headers,
        })
        return await parseDataAs(response, zGetAllauthAppV1ConfigResponse)
      }
      catch (retryError) {
        return await handleAllAuthError(event, retryError)
      }
    }
    await handleAllAuthError(event, error)
  }
})
