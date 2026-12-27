import { FetchError } from 'ofetch'
import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * What a cart load did, on the request's wide event. A signed-in shopper
 * who ends up with no cart, or with a guest cart, is the anomaly worth
 * keeping: the storefront then shows an empty cart while their real one
 * waits in Django. Booleans only, never a token.
 */
interface CartLoadLog {
  id?: string
  signedIn: boolean
  accessToken: boolean
  cartId: boolean
  outcome: 'no-identity' | 'auth-rejected' | 'loaded'
  owner?: 'user' | 'guest'
  lines?: number
}

/**
 * The visitor's cart. `null` says one thing: a visitor who is not signed in and
 * holds no cart. A signed-in shopper always has one in Django, so a sign-in it
 * takes no more, or one that lost its token, is a 401 and never "no cart", nor
 * the guest's cart its cookie may name.
 */
export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const cartSession = useCartSession(event)
  const wideLog = event.context.log
  const report = (load: CartLoadLog) => {
    wideLog?.set({ cart: load })
    const anomalous = load.signedIn && (load.outcome !== 'loaded' || load.owner === 'guest')
    if (anomalous) wideLog?.setLevel('warn')
  }

  let identity: Omit<CartLoadLog, 'outcome'> = { signedIn: false, accessToken: false, cartId: false }

  try {
    const sessionData = await cartSession.getSession()
    const { user, secure } = await readUserSession(event)
    identity = {
      id: sessionData.cartId,
      signedIn: Boolean(user),
      accessToken: Boolean(secure?.accessToken),
      cartId: Boolean(sessionData.cartId),
    }

    const accessToken = await getAllAuthAccessToken(event)
    if (!sessionData.cartId && !accessToken) {
      report({ ...identity, outcome: 'no-identity' })
      return null
    }

    // Here, not first: a visitor with no cart is answered `null` above,
    // which asks Django nothing.
    requireStoreFeature(event, 'cart')
    const headers = await cartSession.getCartHeaders()

    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/cart`, {
      method: 'GET',
      headers,
    })

    const parsedData = await parseDataAs(response, zRetrieveCartResponse)

    await cartSession.handleCartResponse(parsedData)

    report({
      ...identity,
      id: parsedData.uuid,
      outcome: 'loaded',
      owner: parsedData.user ? 'user' : 'guest',
      lines: parsedData.items.length,
    })

    return parsedData
  }
  catch (error) {
    if (identity.signedIn && !identity.accessToken) report({ ...identity, outcome: 'no-identity' })
    else if (error instanceof FetchError && error.status === 401) report({ ...identity, outcome: 'auth-rejected' })
    return handleError(event, error)
  }
})
