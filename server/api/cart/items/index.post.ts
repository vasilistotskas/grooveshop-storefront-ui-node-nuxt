import { defineEventHandler, readValidatedBody, useRuntimeConfig } from 'nuxt/server'

export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'cart')
  const config = useRuntimeConfig()
  const cartSession = useCartSession(event)
  const wideLog = event.context.log

  try {
    const headers = await cartSession.getCartHeaders()
    const body = await readValidatedBody(event, zCreateCartItemBody)
    wideLog?.set({ cart: { item: { productId: body.product, quantity: body.quantity } } })
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/cart/item`, {
      method: 'POST',
      headers: { ...headers, ...browseEventHeaders(event) },
      body,
    })
    const parsedData = await parseDataAs(response, zCreateCartItemResponse)

    if (parsedData.cartId) {
      await cartSession.updateSession({ cartId: parsedData.cartId })
    }

    // The cart the add left behind: the client sets it as its cart, so an
    // add is one request, not an add and a reload.
    return parsedData.cart
  }
  catch (error) {
    return handleError(event, error)
  }
})
