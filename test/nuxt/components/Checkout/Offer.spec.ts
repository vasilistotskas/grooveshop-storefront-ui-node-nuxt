import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import CheckoutOffer from '~/components/Checkout/Offer.vue'
import source from '~/components/Checkout/Offer.vue?raw'
import CheckoutSidebar from '~/components/Checkout/Sidebar.vue'
import WebsideCheckoutSidebar from '~/components/variants/webside/Checkout/Sidebar.vue'
import { CART_FULL } from '~~/test/fixtures/cart'
import { makePricePerUnit } from '~~/test/fixtures/product'
import { makeCheckoutOffer, unpricedQuote } from '~~/test/fixtures/checkoutQuote'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { trees } from '~~/test/helpers/trees'

/**
 * The product the checkout offers to add: its words are the law's
 * (`.claude/rules/ui-and-pages.md`), its prices Django's, and a press the
 * only thing that adds it. What the add does to an order is
 * `useCheckoutSubmit`'s, with its own spec; the keyboard is driven in a real
 * browser (`test/browser/checkoutOffer.spec.ts`).
 */
const ga4 = vi.hoisted(() => ({
  trackViewPromotion: vi.fn(),
  trackSelectPromotion: vi.fn(),
  view: null as null | (() => void),
}))
mockNuxtImport('useGA4', () => () => ({ canTrack: ref(true), trackViewPromotion: ga4.trackViewPromotion, trackSelectPromotion: ga4.trackSelectPromotion }))
mockNuxtImport('useGA4Visibility', () => (_canTrack: unknown, targets: () => HTMLElement[], view: () => void) => {
  ga4.view = () => targets().forEach(view)
})

const texts = componentTexts(source, 'Offer.vue')
const OFFER = makeCheckoutOffer({ name: 'Κλιπ -50% με κάθε power bank' })
const PROMOTION = { promotion_id: '72', promotion_name: OFFER.name, creative_name: 'Κλιπ', creative_slot: 'checkout_summary' }
/** An amount's non-breaking space read as a space. */
const plain = (text: string) => text.replaceAll('\u00A0', ' ')

const mountOffer = (props: Record<string, unknown> = {}) => mountSuspended(CheckoutOffer, {
  route: false,
  props: { offer: OFFER, currency: 'EUR', busy: false, add: () => Promise.resolve(), ...props },
  attachTo: document.body,
})
const ADD = '[data-testid="checkout-offer-add"]'
const OUTCOME = '[data-testid="checkout-offer-outcome"]'

describe('Checkout/Offer', () => {
  beforeEach(() => {
    ga4.view = null
  })

  it('names the product and the two prices with the condition, and no reduction', async () => {
    const wrapper = await mountOffer()

    expect(wrapper.findAll('p').slice(0, 3).map(p => plain(p.text()))).toEqual([
      'Προσθέστε στην παραγγελία σας',
      'Κλιπ',
      '5,00 € μαζί με την παραγγελία σας, μόνο του 10,00 €',
    ])
    expect(wrapper.html()).not.toMatch(/%|<s[ >]|<del|line-through/)
    expect(texts.t('prices', { offerPrice: '€5.00', price: '€10.00' }, { locale: 'en' })).toBe('€5.00 with your order, €10.00 on its own')
    expect(wrapper.get(ADD).attributes('aria-label')).toBe('Προσθήκη: Κλιπ')
    expect(wrapper.get('[role="group"]').attributes('aria-labelledby')).toBe(wrapper.get('p').attributes('id'))
  })

  it('says beside each price what a unit costs, struck through nowhere', async () => {
    // As Django sends it: `priorAmount` is that of the price alone.
    const wrapper = await mountOffer({ offer: makeCheckoutOffer({ pricePerUnit: makePricePerUnit(5, { priorPrice: 10 }) }) })
    const line = wrapper.findAll('p')[2]!

    line.element.querySelectorAll('.sr-only').forEach(words => words.remove())
    expect(plain(line.element.textContent!).replace(/\s+/g, ' ').trim())
      .toBe('5,00 € (6,67 €/λίτρο) μαζί με την παραγγελία σας, μόνο του 10,00 € (13,33 €/λίτρο)')
    expect(wrapper.html()).not.toMatch(/<s[ >]|<del|line-through/)
  })

  it.each([null, undefined])('says no unit price when Django sends %s', async (pricePerUnit) => {
    const wrapper = await mountOffer({ offer: makeCheckoutOffer({ pricePerUnit }) })

    expect(plain(wrapper.findAll('p')[2]!.text())).toBe('5,00 € μαζί με την παραγγελία σας, μόνο του 10,00 €')
  })

  it('draws nothing without an offer', async () => {
    const wrapper = await mountOffer({ offer: null })

    expect(wrapper.find('[data-testid="checkout-offer"]').exists()).toBe(false)
  })

  it('adds on the press only, says so in the live region and takes the focus the row had', async () => {
    const add = vi.fn(async () => {
      await wrapper.setProps({ offer: null })
    })
    const wrapper = await mountOffer({ add })
    const line = wrapper.get(OUTCOME)
    expect(add).not.toHaveBeenCalled()
    expect(line.text()).toBe('')
    expect(line.attributes('role')).toBe('status')

    const button = wrapper.get<HTMLButtonElement>(ADD)
    button.element.focus()
    await button.trigger('click')
    await flushPromises()

    expect(add).toHaveBeenCalledOnce()
    expect(wrapper.find(ADD).exists()).toBe(false)
    // The same element that was there before it spoke.
    expect(wrapper.get(OUTCOME).element).toBe(line.element)
    expect(line.text()).toBe('Προστέθηκε στην παραγγελία: Κλιπ')
    expect(document.activeElement).toBe(line.element)
  })

  it('leaves the focus with a shopper who moved on meanwhile', async () => {
    const field = document.createElement('input')
    document.body.append(field)
    const wrapper = await mountOffer({
      add: async () => {
        field.focus()
        await wrapper.setProps({ offer: null })
      },
    })

    await wrapper.get(ADD).trigger('click')
    await flushPromises()

    expect(document.activeElement).toBe(field)
    field.remove()
  })

  it('gives the next offer a button of its own, without the focus', async () => {
    const next = makeCheckoutOffer({ promotionId: 73, product: { id: 133, name: 'Θήκη', slug: 'thiki', mainImagePath: '' } })
    const wrapper = await mountOffer({ add: () => wrapper.setProps({ offer: next }) })
    const button = wrapper.get<HTMLButtonElement>(ADD)
    button.element.focus()

    await button.trigger('click')
    await flushPromises()

    expect(wrapper.get(ADD).attributes('aria-label')).toBe('Προσθήκη: Θήκη')
    expect(document.activeElement).toBe(wrapper.get(OUTCOME).element)
  })

  const reason = 'Δεν υπάρχει αρκετό απόθεμα για «Κλιπ».'
  it.each([
    ['too few of it', { nonFieldErrors: [reason], code: 'insufficient_stock', fields: { nonFieldErrors: [{ message: reason, code: 'insufficient_stock' }] } }, reason],
    ['a full cart', CART_FULL, CART_FULL.detail],
  ])('shows Django\'s refusal, and keeps the offer the next quote still has: %s', async (_refusal, data, words) => {
    const wrapper = await mountOffer({ add: () => Promise.reject(Object.assign(new Error('400'), { status: 400, data })) })

    await wrapper.get(ADD).trigger('click')
    await flushPromises()

    expect(wrapper.get(OUTCOME).text()).toBe(words)
    expect(wrapper.find(ADD).exists()).toBe(true)
  })

  it('ignores a press while it is busy, and stays focusable', async () => {
    const add = vi.fn(() => Promise.resolve())
    const wrapper = await mountOffer({ add, busy: true })
    const button = wrapper.get(ADD)
    expect(button.attributes('aria-disabled')).toBe('true')
    expect(button.attributes('disabled')).toBeUndefined()

    await button.trigger('click')

    expect(add).not.toHaveBeenCalled()
    expect(ga4.trackSelectPromotion).not.toHaveBeenCalled()
  })

  it('reports the offer seen once, and chosen on the press', async () => {
    const wrapper = await mountOffer()

    ga4.view!()
    ga4.view!()
    expect(ga4.trackViewPromotion.mock.calls).toEqual([[PROMOTION]])
    expect(ga4.trackSelectPromotion).not.toHaveBeenCalled()

    await wrapper.get(ADD).trigger('click')
    expect(ga4.trackSelectPromotion.mock.calls).toEqual([[PROMOTION]])
  })
})

describe.each(trees(CheckoutSidebar, WebsideCheckoutSidebar))('$tree Checkout/Sidebar', ({ C }) => {
  it('puts the offer right under the lines, before the codes', async () => {
    const wrapper = await mountSuspended(C, {
      route: false,
      props: { quote: unpricedQuote(), includeShipping: false },
      slots: { 'items': '<i>items</i>', 'offer': '<i>offer</i>', 'coupon': '<i>coupon</i>', 'gift-card': '<i>gift-card</i>' },
    })

    expect(wrapper.findAll('i').map(slot => slot.text())).toEqual(['items', 'offer', 'coupon', 'gift-card'])
  })
})
