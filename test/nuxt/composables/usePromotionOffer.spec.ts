import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'

/**
 * The offer vocabulary the `/offers` page, the product panel and the
 * checkout picker all render from. Three surfaces reading one Django
 * shape is the reason it exists, so the cases that used to be a
 * per-page `switch` are pinned here once.
 *
 * i18n returns real Greek in the nuxt environment, so the assertions
 * check SHAPE (an interpolated number, a non-empty string, the right
 * number of conditions) rather than exact copy.
 */

const { mockFetch } = vi.hoisted(() => ({
  mockFetch: vi.fn((..._args: any[]) => Promise.resolve({})),
}))
mockNuxtImport('$api', () => mockFetch)

function offer(over: Record<string, any> = {}) {
  return {
    name: 'Προσφορά',
    benefitType: 'PERCENTAGE',
    benefitValue: 10,
    buyQuantity: null,
    getQuantity: null,
    getDiscountPercent: 100,
    minSubtotal: null,
    minQuantity: null,
    maxDiscountAmount: null,
    firstOrderOnly: false,
    usageLimitPerCustomer: null,
    excludeDiscountedProducts: false,
    stackable: true,
    ...over,
  } as any
}

describe('usePromotionOffer', () => {
  it('leads with the percentage for a percentage benefit', () => {
    const { headline } = usePromotionOffer()

    expect(headline(offer({ benefitValue: 20 }))).toContain('20')
  })

  it('formats a fixed-amount benefit as money', () => {
    const { headline } = usePromotionOffer()

    // Greek locale currency formatting — comma decimal separator.
    expect(headline(offer({
      benefitType: 'FIXED_AMOUNT',
      benefitValue: 5,
    }))).toMatch(/5,00/)
  })

  it('gives a numeric benefit as a bare figure, without the headline\'s sign', () => {
    const { figure } = usePromotionOffer()

    expect(figure(offer({ benefitValue: 10 }))).toBe('10%')
    expect(figure(offer({ benefitValue: 12.5 }))).toBe('12,5%')
    // Whole euros drop the cents; a fraction keeps them. Intl puts a
    // no-break space before the sign.
    expect(figure(offer({ benefitType: 'FIXED_AMOUNT', benefitValue: 5 }))).toBe('5\u00A0€')
    expect(figure(offer({ benefitType: 'FIXED_AMOUNT', benefitValue: 2.5 }))).toBe('2,50\u00A0€')
  })

  it.each(['FREE_SHIPPING', 'BXGY', 'FREE_GIFT'])('has no figure for a %s benefit, which keeps its headline', (benefitType) => {
    const { figure } = usePromotionOffer()

    expect(figure(offer({ benefitType }))).toBeNull()
  })

  it('says FREE for a 100% BXGY and DISCOUNTED below that', () => {
    const { headline } = usePromotionOffer()
    const bxgy = (getDiscountPercent: number) => headline(offer({
      benefitType: 'BXGY',
      buyQuantity: 2,
      getQuantity: 1,
      getDiscountPercent,
    }))

    // "2+1 δώρο" vs "2+1 με -50%" — the partial case must not claim
    // the reward is free.
    expect(bxgy(100)).toContain('2')
    expect(bxgy(100)).not.toContain('50')
    expect(bxgy(50)).toContain('50')
  })

  it('falls back to the promotion name for an unknown benefit type', () => {
    const { headline } = usePromotionOffer()

    expect(headline(offer({ benefitType: 'SOMETHING_NEW', name: 'Νέο' })))
      .toBe('Νέο')
  })

  it('lists only the conditions that are actually set', () => {
    const { conditions } = usePromotionOffer()

    expect(conditions(offer())).toEqual([])
    expect(conditions(offer({
      minSubtotal: 40,
      maxDiscountAmount: 10,
      firstOrderOnly: true,
      excludeDiscountedProducts: true,
      stackable: false,
    }))).toHaveLength(5)
  })

  it('says what does not combine is alone on the product, not in the cart', () => {
    const { conditions } = usePromotionOffer()

    expect(conditions(offer({ stackable: false })))
      .toEqual(['Δεν συνδυάζεται με άλλες προσφορές στο ίδιο προϊόν'])
  })

  it.each(['FREE_SHIPPING', 'FREE_GIFT'])(
    'does not say that %s cannot be combined: it always is',
    (benefitType) => {
      const { conditions } = usePromotionOffer()

      expect(conditions(offer({ benefitType, stackable: false }))).toEqual([])
    },
  )

  it('ignores a minimum quantity of one — every cart meets it', () => {
    const { conditions } = usePromotionOffer()

    expect(conditions(offer({ minQuantity: 1 }))).toEqual([])
    expect(conditions(offer({ minQuantity: 3 }))).toHaveLength(1)
  })

  it('ignores a zero threshold rather than printing "from 0,00 €"', () => {
    const { conditions } = usePromotionOffer()

    expect(conditions(offer({ minSubtotal: 0, maxDiscountAmount: 0 })))
      .toEqual([])
  })

  it('returns no expiry for an open-ended offer', () => {
    const { expiry } = usePromotionOffer()

    expect(expiry(null)).toBeNull()
    expect(expiry('not-a-date')).toBeNull()
  })

  describe('expiry against a pinned clock', () => {
    // Pinned so the rendered date cannot collide with the day count: an
    // unpinned clock put "30 Οκτ" next to "in 30 days" on every 30th.
    const NOW = new Date('2026-03-10T12:00:00Z')
    const inDays = (days: number) =>
      new Date(NOW.getTime() + days * 86_400_000).toISOString()

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(NOW)
    })
    afterEach(() => {
      vi.useRealTimers()
    })

    it('phrases a near expiry as a day count', () => {
      const { expiry } = usePromotionOffer()

      expect(expiry(inDays(3))).toMatch(/\b3\b/)
    })

    // Ten in the evening of 1 December in the shop.
    it.each([
      ['later that night', '2026-12-01T21:59:00Z', 'promotion.expiry.today'],
      ['the end of the next day, 26 hours later', '2026-12-02T21:59:00Z', 'promotion.expiry.tomorrow'],
      ['the morning of the next day, 10 hours later', '2026-12-02T06:00:00Z', 'promotion.expiry.tomorrow'],
      ['midnight, which is no longer part of the offer', '2026-12-01T22:00:00Z', 'promotion.expiry.today'],
      ['the midnight after the next day', '2026-12-02T22:00:00Z', 'promotion.expiry.tomorrow'],
      ['already over', '2026-11-30T10:00:00Z', 'promotion.expiry.today'],
    ])('counts the shop\'s days, not blocks of 24 hours: %s', (_end, endsAt, key) => {
      vi.setSystemTime(new Date('2026-12-01T20:00:00Z'))
      const { expiry } = usePromotionOffer()

      expect(expiry(endsAt)).toBe(useNuxtApp().$i18n.t(key))
    })

    it('counts a day across the change of the clocks, which has 23 or 25 hours', () => {
      const { expiry } = usePromotionOffer()
      for (const [now, end] of [['2026-03-28T22:30:00Z', '2026-03-29T21:30:00Z'], ['2026-10-24T21:30:00Z', '2026-10-25T22:30:00Z']] as const) {
        vi.setSystemTime(new Date(now))
        expect(expiry(end)).toBe(useNuxtApp().$i18n.t('promotion.expiry.tomorrow'))
      }
    })

    it('names the last day of an offer that ends at midnight', () => {
      const { expiry } = usePromotionOffer()

      // 00:00 of 1 April in the shop.
      expect(expiry('2026-03-31T21:00:00Z')).toBe(useNuxtApp().$i18n.t('promotion.expiry.on', { date: '31 Μαρ' }))
    })

    it('phrases a distant expiry as the calendar date, not "in 30 days"', () => {
      // Beyond a week the countdown stops helping, so it becomes a date.
      const { expiry } = usePromotionOffer()

      const distant = expiry(inDays(30))
      expect(distant).toContain('9 Απρ')
      expect(distant).not.toMatch(/\b30\b/)
    })
  })

  it('translates an ACP rejection reason and survives an unknown one', () => {
    const { rejectionMessage } = usePromotionOffer()

    const known = rejectionMessage('discount_code_minimum_not_met')
    // A minimum is an amount OR an item count, so the message names neither.
    expect(known).toContain('ελάχιστη προϋπόθεση')

    // A code whose products are not in the basket says exactly that.
    expect(rejectionMessage('discount_code_not_applicable')).toContain('Κανένα προϊόν')

    // Django owns the vocabulary and can gain a value first; the
    // shopper must never be shown the raw key path.
    const unknown = rejectionMessage('discount_code_from_the_future')
    expect(unknown).not.toContain('promotion.rejection')
    expect(unknown).toBe(rejectionMessage(null))
  })

  it('gives every benefit type its own icon and colour', () => {
    const { icon, color } = usePromotionOffer()
    const types = [
      'PERCENTAGE',
      'FIXED_AMOUNT',
      'FREE_SHIPPING',
      'BXGY',
      'FREE_GIFT',
    ]

    for (const benefitType of types) {
      expect(icon(offer({ benefitType }))).toMatch(/^i-heroicons-/)
      expect(color(offer({ benefitType }))).toEqual(expect.any(String))
    }
    // An unmapped type still renders something rather than undefined.
    expect(icon(offer({ benefitType: 'NEW' }))).toMatch(/^i-heroicons-/)
    expect(color(offer({ benefitType: 'NEW' }))).toBe('primary')
  })
})
