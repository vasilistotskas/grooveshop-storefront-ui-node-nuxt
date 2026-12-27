import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import CouponInput from '~/components/Checkout/CouponInput.vue'
import WebsideCouponInput from '~/components/variants/webside/Checkout/CouponInput.vue'
import type { Cart } from '~~/shared/openapi/types.gen'
import { makeCart } from '~~/test/fixtures/cart'
import type { CartOverrides } from '~~/test/fixtures/cart'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { failWith } from '~~/test/helpers/api'
import { fillBeforeHydration } from '~~/test/helpers/hydration'

/**
 * The coupon field at checkout. A code goes to Django (`POST
 * /api/cart/coupon`), the cart is re-read, and the applied code shows
 * what IT earned. The widget is a commercial feature behind two gates —
 * the tenant's plan and the merchant's runtime setting — and fails
 * CLOSED on both.
 *
 * One `createApiMock` answers `$api` (the POST/DELETE, the cart
 * refresh) and `$fetch` (the `useApi` settings payload and the coupon
 * picker's list), so every request the widget makes is visible here.
 * The cart is the real Pinia store.
 *
 * The webside copy differs only in rendering the prefixed
 * `WebsideCheckoutCouponPicker`.
 */

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const flags = vi.hoisted(() => ({ promotionsSetting: 'true' as string | null }))

/** The cart Django returns after the request under test. */
let cartAfter: Cart

function routes(extra: Record<string, unknown> = {}) {
  api.routes({
    '/api/settings/public': () => {
      if (flags.promotionsSetting === null) throw Object.assign(new Error('Bad Gateway'), { status: 502 })
      return { settings: { PROMOTIONS_ENABLED: flags.promotionsSetting } }
    },
    '/api/cart': () => cartAfter,
    // Applying and removing a code both answer with the updated cart.
    '/api/cart/coupon': () => cartAfter,
    '/api/cart/coupons': [],
    ...extra,
  })
}

function reject(data: Record<string, unknown> | undefined) {
  return failWith(400, data)
}

const t = (key: string, params: Record<string, unknown> = {}): string => useNuxtApp().$i18n.t(key, params)
const text = (wrapper: VueWrapper) => wrapper.text().replace(/\u00A0/g, ' ')

type CouponRow = Cart['appliedCoupons'][number]

/** A cart carrying one attached code, with what the engine says it does. */
function withCoupon(code: string, row: Partial<CouponRow> = {}, overrides: CartOverrides = {}): CartOverrides {
  const coupon: CouponRow = { code, amount: 0, freeShipping: false, gift: false, rejection: null, ...row }
  return {
    appliedCouponCodes: [code],
    appliedCoupons: [coupon],
    appliedPromotions: coupon.amount > 0 ? [{ promotionId: 3, name: '-5€ σε αγορές από 49€', code, amount: coupon.amount }] : [],
    ...overrides,
  }
}

/**
 * The webside copy is the webside alert; the default is the redesign's
 * soft-success row. They share the request contract, so one body runs
 * over both and the markup differences are named in `removeButton`.
 */
describe.each(trees(CouponInput, WebsideCouponInput))('$tree Checkout/CouponInput', ({ tree, C, own }) => {
  beforeEach(() => {
    clearNuxtData()
    useToast().clear()
    flags.promotionsSetting = 'true'
    // Both trees decide from the feature: the plan flag below is on only
    // to show it plays no part.
    setTenant({ promotionsEnabled: true })
    setTenantFeatures({ promotions: true })
    useCartStore().cart = makeCart()
    cartAfter = makeCart()
    routes()
  })

  async function mount() {
    const wrapper = await mountSuspended(C, { route: false })
    // The coupon picker reads an un-awaited `useApi`; the mock answers at once.
    await flushPromises()
    return wrapper
  }

  async function submitCode(wrapper: VueWrapper, code: string) {
    await wrapper.find('input').setValue(code)
    await wrapper.find('form').trigger('submit')
    await flushPromises()
  }

  const toasts = () => useToast().toasts.value

  // The webside alert removes a code from its close button; the redesign
  // has a text button of its own.
  const removeButton = (wrapper: VueWrapper) => tree === 'webside'
    ? wrapper.find('[data-slot="close"]')
    : wrapper.findAll('button').find(button => button.text() === 'Αφαίρεση')

  // The server's page takes input before its scripts run.
  it('keeps what was typed before the page was ready', async () => {
    const values = { code: 'SAVE10' }

    expect(await fillBeforeHydration(C, values)).toEqual(values)
  })

  describe('applying a code', () => {
    it('sends the trimmed code, takes the cart it answers with and shows the code as applied', async () => {
      cartAfter = makeCart(withCoupon('WELCOME10', { amount: 5 }))
      const wrapper = await mount()

      await submitCode(wrapper, '  WELCOME10 ')

      expect(api.callsTo('/api/cart/coupon')).toEqual([
        { url: '/api/cart/coupon', options: expect.objectContaining({ method: 'POST', body: { code: 'WELCOME10' } }) },
      ])
      expect(api.callsTo('/api/cart')).toEqual([])
      expect(wrapper.find('form').exists()).toBe(false)
      expect(text(wrapper)).toContain('WELCOME10')
      expect(text(wrapper)).toContain('-5,00 €')
    })

    it('confirms with the discount the code earned', async () => {
      cartAfter = makeCart(withCoupon('WELCOME10', { amount: 5 }))
      const wrapper = await mount()

      await submitCode(wrapper, 'WELCOME10')

      expect(toasts()).toHaveLength(1)
      expect(toasts()[0]).toMatchObject({ color: 'success', title: 'Το κουπόνι εφαρμόστηκε' })
      expect(String(toasts()[0]!.description).replace(/\u00A0/g, ' ')).toBe('Έκπτωση 5,00 €')
    })

    it('confirms free delivery for a code whose benefit is free shipping', async () => {
      cartAfter = makeCart(withCoupon('SHIPFREE', { freeShipping: true }))
      const wrapper = await mount()

      await submitCode(wrapper, 'shipfree')

      expect(toasts()[0]!.description).toBe(tree === 'webside' ? 'Η αποστολή σας είναι δωρεάν' : 'Η αποστολή σου είναι δωρεάν')
    })

    it('confirms the gift for a code whose benefit is a gift', async () => {
      cartAfter = makeCart(withCoupon('GIFT', { gift: true }))
      const wrapper = await mount()

      await submitCode(wrapper, 'GIFT')

      expect(toasts()[0]!.description).toBe(tree === 'webside' ? 'Το δώρο σας είναι στο καλάθι' : 'Το δώρο σου είναι στο καλάθι')
    })

    it('keeps the apply button disabled until something other than spaces is typed', async () => {
      const wrapper = await mount()
      const apply = () => wrapper.find('button[type="submit"]')
      expect(apply().attributes()).toHaveProperty('disabled')

      await wrapper.find('input').setValue('   ')
      expect(apply().attributes()).toHaveProperty('disabled')

      await wrapper.find('input').setValue('SAVE5')
      expect(apply().attributes()).not.toHaveProperty('disabled')
    })

    it('says nothing of a code whose cart was let go before it was answered', async () => {
      const { promise, resolve } = Promise.withResolvers<unknown>()
      const wrapper = await mount()
      api.routes({ '/api/cart/coupon': () => promise, '/api/cart/clear-session': {} })
      await submitCode(wrapper, 'SAVE10')
      const before = text(wrapper)

      await useCartStore().cleanCartState()
      resolve(makeCart({ items: [] }))
      await flushPromises()

      expect(useCartStore().cart).toBeNull()
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(before).not.toContain('δεν')
    })

    it('refuses a code shorter than three characters without asking Django', async () => {
      const wrapper = await mount()

      await submitCode(wrapper, 'AB')

      expect(api.callsTo('/api/cart/coupon')).toEqual([])
      await vi.waitFor(() => expect(text(wrapper)).toContain('Ο κωδικός είναι πολύ σύντομος'))
    })
  })

  describe.runIf(tree === 'default')('the redesigned row', () => {
    it('names the applied code and says it is applied', async () => {
      useCartStore().cart = makeCart(withCoupon('SAVE5', { amount: 5 }))
      const wrapper = await mount()

      expect(wrapper.find('.font-mono').text()).toBe('SAVE5')
      expect(text(wrapper)).toContain('εφαρμόστηκε')
    })

    it('asks for the code in a field labelled "Κωδικός κουπονιού"', async () => {
      const wrapper = await mount()

      expect(wrapper.find('input').attributes('placeholder')).toBe('Κωδικός κουπονιού')
      expect(wrapper.find('input').attributes('aria-label')).toBe('Κωδικός κουπονιού')
    })
  })

  describe('a refused code', () => {
    it.each([
      ['Django\'s machine-readable reason, translated', { detail: 'refused', reason: 'discount_code_minimum_not_met' }, (): string => t('promotion.rejection.discount_code_minimum_not_met')],
      ['Django\'s detail when it gives no reason', { detail: 'Ο κωδικός έχει λήξει' }, (): string => 'Ο κωδικός έχει λήξει'],
      ['the generic refusal when the error carries nothing', undefined, (): string => t('promotion.rejection.generic')],
    ])('shows %s', async (_case, data, expected) => {
      routes({ '/api/cart/coupon': reject(data) })
      const wrapper = await mount()

      await submitCode(wrapper, 'WELCOME10')

      expect(text(wrapper)).toContain(expected())
      expect(wrapper.find('form').exists()).toBe(true)
    })

    it('clears the refusal once the picker applies a coupon', async () => {
      routes({ '/api/cart/coupon': reject({ reason: 'discount_code_expired' }) })
      const wrapper = await mount()
      await submitCode(wrapper, 'OLD')
      expect(text(wrapper)).toContain(t('promotion.rejection.discount_code_expired'))

      wrapper.findComponent({ name: own('CheckoutCouponPicker') }).vm.$emit('applied', 'SAVE5')
      await flushPromises()

      expect(text(wrapper)).not.toContain(t('promotion.rejection.discount_code_expired'))
    })
  })

  describe('an applied code', () => {
    it('shows the coupon its OWN amount, not the cart\'s total discount', async () => {
      // Two automatic offers worth 34,98 plus a 5,00 code. The row used
      // to read -39,98 for SAVE5 — the cart's whole discount credited to
      // the coupon.
      useCartStore().cart = makeCart({
        promotionDiscount: 39.98,
        appliedCouponCodes: ['SAVE5'],
        appliedCoupons: [{ code: 'SAVE5', amount: 5, freeShipping: false, gift: false, rejection: null }],
        appliedPromotions: [
          { promotionId: 4, name: '-15% στην κατηγορία', code: null, amount: 14.99 },
          { promotionId: 5, name: '2+1 δώρο', code: null, amount: 19.99 },
          { promotionId: 3, name: '-5€ σε αγορές από 49€', code: 'SAVE5', amount: 5 },
        ],
      })
      const wrapper = await mount()

      expect(text(wrapper)).toContain('SAVE5')
      expect(text(wrapper)).toContain('-5,00 €')
      expect(text(wrapper)).not.toContain('39,98')
      expect(wrapper.find('form').exists()).toBe(false)
    })

    it('says why a code stopped applying, in the refusal vocabulary', async () => {
      // The cart costs no less with the code than with the automatic offer.
      useCartStore().cart = makeCart(withCoupon('SAVE5', { rejection: 'discount_code_combination_disallowed' }, {
        promotionDiscount: 30,
        appliedPromotions: [{ promotionId: 9, name: 'Μεγάλη προσφορά', code: null, amount: 30 }],
      }))
      const wrapper = await mount()

      expect(text(wrapper)).toContain('SAVE5')
      expect(text(wrapper)).toContain('Το καλάθι σου έχει ήδη ίση ή καλύτερη προσφορά')
      expect(text(wrapper)).not.toContain('30,00')
    })

    it('shows free delivery for a free-shipping code, never "a better offer"', async () => {
      // Demo store, 2026-10-11: SHIPFREE read "Ισχύει καλύτερη προσφορά"
      // while it was waiving shipping, because the row only knew money.
      useCartStore().cart = makeCart(withCoupon('SHIPFREE', { freeShipping: true }))
      const wrapper = await mount()

      expect(text(wrapper)).toContain('SHIPFREE')
      expect(text(wrapper)).toContain(t('promotion.benefit.free_shipping'))
      expect(text(wrapper)).not.toContain(t('promotion.rejection.discount_code_combination_disallowed'))
    })

    it('shows the gift for a gift code', async () => {
      useCartStore().cart = makeCart(withCoupon('GIFT', { gift: true }))
      const wrapper = await mount()

      expect(text(wrapper)).toContain(t('promotion.benefit.free_gift'))
    })

    it('says when a gift code\'s gift ran out', async () => {
      useCartStore().cart = makeCart(withCoupon('GIFT', { rejection: 'discount_code_gift_unavailable' }))
      const wrapper = await mount()

      expect(text(wrapper)).toContain(t('promotion.rejection.discount_code_gift_unavailable'))
      expect(text(wrapper)).not.toContain(t('promotion.benefit.free_gift'))
    })

    it('removes the code from its remove control and offers the field again', async () => {
      useCartStore().cart = makeCart(withCoupon('SAVE5', { amount: 5 }))
      cartAfter = makeCart()
      const wrapper = await mount()

      await removeButton(wrapper)!.trigger('click')
      await flushPromises()

      expect(api.callsTo('/api/cart/coupon')).toEqual([
        { url: '/api/cart/coupon', options: expect.objectContaining({ method: 'DELETE' }) },
      ])
      expect(api.callsTo('/api/cart')).toEqual([])
      expect(wrapper.find('form').exists()).toBe(true)
      expect(text(wrapper)).not.toContain('SAVE5')
    })
  })

  describe('the promotions feature', () => {
    it('renders nothing when the store lacks it, plan flag and setting on', async () => {
      setTenantFeatures({ promotions: false })
      const wrapper = await mount()

      expect(wrapper.find('form').exists()).toBe(false)
    })

    it.each([
      ['the setting is off', 'false'],
      ['the setting is missing', ''],
      ['the settings lookup fails', null],
    ])('decides from the feature alone: still renders when %s', async (_case, setting) => {
      flags.promotionsSetting = setting
      const wrapper = await mount()

      expect(wrapper.find('form').exists()).toBe(true)
    })
  })

  describe('wholesale carts', () => {
    const wholesale = (allowPromotions: boolean, appliedCouponCodes: string[] = []) => makeCart({
      appliedCouponCodes,
      // Django refuses every code on a wholesale cart that does not stack.
      appliedCoupons: appliedCouponCodes.map(code => ({
        code,
        amount: 0,
        freeShipping: false,
        gift: false,
        rejection: 'discount_code_combination_disallowed' as const,
      })),
      b2bPricing: { applied: true, groupName: 'Wholesale', allowPromotions, allowLoyalty: false },
    })

    it('hides the field, because Django refuses new codes on a wholesale cart', async () => {
      useCartStore().cart = wholesale(false)
      const wrapper = await mount()

      expect(wrapper.find('form').exists()).toBe(false)
    })

    it('keeps the widget when a code is already attached, so it can be removed', async () => {
      useCartStore().cart = wholesale(false, ['WELCOME10'])
      const wrapper = await mount()

      expect(text(wrapper)).toContain('WELCOME10')
      expect(text(wrapper)).toContain('Οι κωδικοί δεν ισχύουν στις τιμές χονδρικής')
      expect(text(wrapper)).not.toContain('ίση ή καλύτερη προσφορά')
      expect(removeButton(wrapper)).toBeDefined()
      expect(removeButton(wrapper)!.exists()).toBe(true)
    })

    it('shows the field when the merchant lets promotions stack', async () => {
      useCartStore().cart = wholesale(true)
      const wrapper = await mount()

      expect(wrapper.find('form').exists()).toBe(true)
    })
  })

  it('clears the vertical UFormField container margin when the label is sr-only', async () => {
    const wrapper = await mount()
    // Class is the contract: Nuxt UI's vertical UFormField adds `mt-1`
    // (4 px) to its container slot whenever `label` is set; with an
    // `sr-only` label that gap pushes the field 4 px lower than the button.
    const label = wrapper.find('[data-slot="label"]')
    expect(label.classes()).toContain('sr-only')
    const container = wrapper.find('[data-slot="root"] > div:last-child')
    expect(container.classes()).toContain('mt-0')
    expect(container.classes()).not.toContain('mt-1')
  })
})
