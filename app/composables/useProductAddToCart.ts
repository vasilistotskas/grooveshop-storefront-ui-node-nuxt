/**
 * An add-to-cart control apart from its drawing, the one every design's buy
 * button (`Button/Product/AddToCart` and the tenants' own) and a section's
 * button (`PageSection/Action/AddToCart`) share: the product's name, whether
 * another `quantity` of it can be bought, and the click (`useAddToCart`), announced as every add
 * is (`useCartAddedAnnouncement`).
 *
 * A product the cart has a line of is judged by that line alone, by what Django
 * says this cart can have (`availableQuantity`); any other by its own `active`
 * and `stock`, all there is to go by.
 *
 * The cart counts only once the button has mounted: the page is rendered
 * without the shopper's cart, and a button that hydrates later (a section
 * reached by scrolling) with the cart at hand would otherwise start from
 * another state than its HTML, which Vue does not repair in production.
 *
 * `t` is the drawing's, with the toast words those two name.
 */
export function useProductAddToCart(options: {
  t: ReturnType<typeof useI18n>['t']
  product: Ref<Product | ProductCard>
  quantity: Ref<number>
}) {
  const { t, product, quantity } = options
  const { locale } = useI18n({ useScope: 'global' })
  const { getCartItemByProductId } = useCartStore()
  const mounted = useMounted()

  const productName = computed(() => {
    if ('name' in product.value && typeof product.value.name === 'string') {
      return product.value.name
    }
    return extractTranslated(product.value, 'name', locale.value)
  })

  // A search result (`ProductMeiliSearchResult`) names its product in
  // `master`; a product, in `id`.
  const productId = computed(() => {
    if ('master' in product.value && typeof product.value.master === 'number') {
      return product.value.master
    }
    return product.value.id
  })

  const disabled = computed(() => {
    const line = mounted.value && getCartItemByProductId(productId.value)
    if (line) return (line.quantity ?? 0) + quantity.value > line.availableQuantity
    const { active, stock } = product.value
    return active === false || stock === 0 || Boolean(stock && quantity.value > stock)
  })

  const { announce } = useCartAddedAnnouncement({ t, product, name: productName })
  const { addToCart } = useAddToCart({ t, productId, quantity, name: productName, onAdded: announce })

  return { productName, disabled, addToCart }
}
