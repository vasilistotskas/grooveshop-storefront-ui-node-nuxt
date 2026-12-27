/**
 * Says what an answer told of the cart before there was a page to say it on
 * (`useCartNotice`): while the server drew one, or on the way through a cart
 * link. Not on the page builder's pages, which are no shopper's visit.
 */
export default defineNuxtPlugin({
  name: 'cart-notice',
  setup() {
    if (useBuilderSurface()) return
    const { tellKept } = useCartNotice()
    onNuxtReady(tellKept)
  },
})
