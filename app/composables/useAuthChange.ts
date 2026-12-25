import type { FetchContext, FetchResponse } from 'ofetch'
import type { H3Error } from 'h3'

/**
 * The hooks of an allauth request that tell the app what its answer says of the
 * session (`auth:change`): spread `authChange()` into the request's options as
 * it is sent.
 *
 * An answer that comes once another shopper has the tab, or none, says nothing
 * of them. Taken for theirs, an expired session from before a sign-in cleared
 * the new one (#874).
 */
export function useAuthChange() {
  const askedByShopper = useSameShopper()
  return (meta: AuthChangeMeta = {}) => {
    const sameShopper = askedByShopper()
    return {
      async onResponse({ response }: FetchContext & { response: FetchResponse<AllAuthResponse> }) {
        if (sameShopper()) await onAllAuthResponse(response, meta)
      },
      async onResponseError({ response }: FetchContext & { response: FetchResponse<H3Error<AllAuthResponseError>> }) {
        if (sameShopper()) await onAllAuthResponseError(response, meta)
      },
    }
  }
}
