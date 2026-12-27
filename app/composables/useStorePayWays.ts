/**
 * The store's active pay ways, ONE entry for every reader (the footer, the
 * cart page's and the checkout's "ways to pay" line, the assurances, the
 * checkout's success page). Readers of one key must pass identical options,
 * so all come here.
 *
 * The REQUEST is gated, not just the render: a store without the cart
 * has no checkout and asks for no pay ways.
 */
export function useStorePayWays() {
  const cartEnabled = useStoreFeature('cart')

  return useApi('/api/pay-way', {
    key: 'footer-pay-ways',
    query: { active: 'true', pageSize: 50 },
    enabled: cartEnabled,
    // webside's footer hydrates when it comes into view, after the app has.
    getCachedData: payloadCachedData,
  })
}
