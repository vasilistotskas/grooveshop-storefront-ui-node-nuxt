import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ProductCardSkeleton from '~/components/Product/CardSkeleton.vue'
import { setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The skeleton exists to hold the card's space, so what is worth
 * asserting is that it IS a card-shaped hole: the same element, the
 * same frame, the same reserved image. Its internal rows are styling
 * and change with the design — the parity guard in
 * `test/unit/source-rules/card-skeleton-parity.spec.ts` is what
 * stops the two drifting apart.
 */
describe('ProductCardSkeleton', () => {
  it('is a list item, like the card it stands in for', async () => {
    const wrapper = await mountSuspended(ProductCardSkeleton, { route: false })

    expect(wrapper.element.tagName).toBe('LI')
  })

  it('follows the card out of a list', async () => {
    // A carousel slide and a plain grid are not lists; an `<li>` with
    // no list parent is invalid and is announced as a list of one.
    const wrapper = await mountSuspended(ProductCardSkeleton, {
      route: false,
      props: { as: 'div' },
    })

    expect(wrapper.element.tagName).toBe('DIV')
  })

  it.each([
    ['with the rating of a store that has reviews', true, 6],
    ['without one where reviews are off', false, 5],
  ])('reserves every row of the card, %s', async (_what, productReviews, rows) => {
    setTenantFeatures({ productReviews })
    const wrapper = await mountSuspended(ProductCardSkeleton, { route: false })

    // Image, brand, two title lines, rating, price — the buy button
    // sits on the photograph, or beside the price on a phone.
    expect(wrapper.findAllComponents({ name: 'USkeleton' })).toHaveLength(rows)
  })
})
