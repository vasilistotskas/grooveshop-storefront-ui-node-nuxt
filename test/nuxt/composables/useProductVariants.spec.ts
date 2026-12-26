/**
 * Picking a value on one axis navigates to a sibling product, keeping
 * the other axes where they are when that combination exists and
 * falling back to the closest sibling when it does not. The value cards
 * show the lowest price across the siblings carrying the value, with an
 * "από" prefix when those prices differ.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { ProductVariant, ProductVariantsResponse } from '~~/shared/openapi/types.gen'
import { FIXTURE_TIMESTAMP, makePricePerUnit } from '~~/test/fixtures/product'
import { wholesalePricing } from '~~/test/helpers/wholesale'

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const b2bPrice = vi.hoisted(() => vi.fn((_id: number): { finalPrice: string } | undefined => undefined))
const registerB2BPrice = vi.hoisted(() => vi.fn())
mockNuxtImport('useB2BPricing', () => () => wholesalePricing(b2bPrice, { register: registerB2BPrice }))

const COLOUR = 1
const RED = 10
const BLUE = 11
const MEMORY = 2
const GB64 = 20
const GB128 = 21

function variant(id: number, values: Record<number, number>, finalPrice: number, mainImagePath: string): ProductVariant {
  return {
    id,
    embeddedVideos: [],
    translations: { el: { name: `Κινητό ${id}` } },
    slug: `phone-${id}`,
    active: true,
    stock: 5,
    price: finalPrice,
    finalPrice,
    discountPercent: 0,
    effectivePrice: finalPrice,
    priorPrice: null,
    announcedDiscountPercent: null,
    reductionStartedAt: null,
    mainImagePath,
    attributeValues: Object.entries(values).map(([attributeId, attributeValueId]) => ({
      id: id * 10 + Number(attributeId),
      attributeId: Number(attributeId),
      attributeName: '',
      isVariant: true,
      schemaProperty: '',
      attributeValueId,
      value: '',
      createdAt: FIXTURE_TIMESTAMP,
    })),
  }
}

/** Red in 64/128 GB, blue in 64 GB only — blue/128 does not exist. */
const PHONES: ProductVariantsResponse = {
  axes: [
    { id: COLOUR, name: 'Χρώμα', schemaProperty: 'color', values: [{ id: RED, value: 'Κόκκινο' }, { id: BLUE, value: 'Μπλε' }] },
    { id: MEMORY, name: 'Μνήμη', schemaProperty: '', values: [{ id: GB64, value: '64GB' }, { id: GB128, value: '128GB' }] },
  ],
  // Blue/64 is listed before red/64 so a "first candidate" shortcut
  // would pick the wrong colour.
  variants: [
    variant(103, { [COLOUR]: BLUE, [MEMORY]: GB64 }, 520, 'blue.jpg'),
    variant(101, { [COLOUR]: RED, [MEMORY]: GB64 }, 500, 'red.jpg'),
    variant(102, { [COLOUR]: RED, [MEMORY]: GB128 }, 600, 'red.jpg'),
  ],
}

describe('useProductVariants', () => {
  beforeEach(() => {
    clearNuxtData()
    api.routes({ '/api/products/*': PHONES })
  })

  it('fetches the viewed product\'s variant group', async () => {
    await useProductVariants(102, 7)

    expect(api.callsTo('/api/products/*').map(call => call.url)).toEqual(['/api/products/102/variants'])
  })

  it('selects the viewed product\'s value on each axis', async () => {
    const { currentVariant, currentValueFor, isCurrentValue } = await useProductVariants(102, 7)

    expect(currentVariant.value?.id).toBe(102)
    expect(currentValueFor(COLOUR)).toBe(RED)
    expect(isCurrentValue(MEMORY, GB128)).toBe(true)
    expect(isCurrentValue(MEMORY, GB64)).toBe(false)
  })

  it('keeps the other axes when switching one, choosing the sibling that matches them', async () => {
    const { resolveTarget } = await useProductVariants(102, 7)

    // On red/128, picking 64 GB must stay red.
    expect(resolveTarget(MEMORY, GB64)?.id).toBe(101)
  })

  it('falls back to the sibling carrying the value when the exact combination does not exist', async () => {
    const { resolveTarget, variantForValue } = await useProductVariants(102, 7)

    // Blue/128 does not exist: blue/64 is the only blue.
    expect(resolveTarget(COLOUR, BLUE)?.id).toBe(103)
    expect(variantForValue(COLOUR, BLUE)?.id).toBe(103)
  })

  it('resolves nothing for a value no sibling carries', async () => {
    const { resolveTarget, minPriceForValue } = await useProductVariants(102, 7)

    expect(resolveTarget(COLOUR, 999)).toBeUndefined()
    expect(minPriceForValue(COLOUR, 999)).toBeUndefined()
  })

  it('prices a value card at its cheapest sibling, flagged as a range when prices differ', async () => {
    const { minPriceForValue, valueHasPriceRange } = await useProductVariants(102, 7)

    expect(minPriceForValue(COLOUR, RED)).toBe(500)
    expect(valueHasPriceRange(COLOUR, RED)).toBe(true)
    expect(minPriceForValue(COLOUR, BLUE)).toBe(520)
    expect(valueHasPriceRange(COLOUR, BLUE)).toBe(false)
  })

  it('prices a value at its promotion price, as the sibling\'s own page does', async () => {
    api.routes({
      '/api/products/*': { ...PHONES, variants: PHONES.variants.map(phone => ({ ...phone, effectivePrice: phone.finalPrice * 0.9 })) },
    })

    const { minPriceForValue } = await useProductVariants(102, 7)

    expect([minPriceForValue(COLOUR, RED), minPriceForValue(COLOUR, BLUE)]).toEqual([450, 468])
  })

  it('prices a value at the shopper\'s wholesale price, which can close or open its range', async () => {
    // Red 64/128 GB cost the same wholesale; 64 GB is dearer in blue.
    b2bPrice.mockImplementation(id => ({ 101: { finalPrice: '480' }, 102: { finalPrice: '480' }, 103: { finalPrice: '510' } })[id])

    const { minPriceForValue, valueHasPriceRange } = await useProductVariants(102, 7)

    const prices = [[COLOUR, RED], [COLOUR, BLUE], [MEMORY, GB64]].map(([axis, value]) =>
      [minPriceForValue(axis!, value!), valueHasPriceRange(axis!, value!)])
    b2bPrice.mockReset()

    expect(registerB2BPrice).toHaveBeenLastCalledWith([103, 101, 102])
    expect(prices).toEqual([[480, false], [510, false], [480, true]])
  })

  it('gives a value the price per unit of the pack its price is for, not the lowest one', async () => {
    // Red is 500 for a kilogram and 600 for three: the card says 500, so 500 a kilogram.
    const packs: Record<number, number> = { 101: 1, 102: 3, 103: 2 }
    api.routes({ '/api/products/*': { ...PHONES, variants: PHONES.variants.map(phone => ({ ...phone, pricePerUnit: makePricePerUnit(phone.finalPrice, { quantity: packs[phone.id], unit: 'kg' }) })) } })

    const { perUnitForValue } = await useProductVariants(102, 7)

    expect(perUnitForValue(COLOUR, RED)?.amount).toBe(500)
    expect(perUnitForValue(COLOUR, BLUE)?.amount).toBe(260)
    expect(perUnitForValue(COLOUR, 999)).toBeUndefined()
  })

  it('takes the pack a pick opens when two cost the same', async () => {
    const same = [[103, 2], [101, 1], [102, 4]] as const
    api.routes({ '/api/products/*': { ...PHONES, variants: same.map(([id, quantity]) => ({ ...PHONES.variants.find(phone => phone.id === id)!, finalPrice: 400, effectivePrice: 400, pricePerUnit: makePricePerUnit(400, { quantity, unit: 'kg' }) })) } })

    const { perUnitForValue, resolveTarget } = await useProductVariants(102, 7)

    expect(resolveTarget(COLOUR, RED)?.id).toBe(102)
    expect(perUnitForValue(COLOUR, RED)?.amount).toBe(100)
  })

  it('renders image cards only for an axis whose values look different', async () => {
    const { axisHasDistinctImages } = await useProductVariants(102, 7)

    expect(axisHasDistinctImages(COLOUR)).toBe(true)
    // Both memory cards resolve to a red phone: same image.
    expect(axisHasDistinctImages(MEMORY)).toBe(false)
    expect(axisHasDistinctImages(999)).toBe(false)
  })

  it.each([
    ['more than one sibling on an axis', PHONES, true],
    ['a single sibling', { ...PHONES, variants: PHONES.variants.slice(0, 1) }, false],
    ['no axes', { ...PHONES, axes: [] }, false],
  ])('offers a selector only with %s', async (_case, response, expected) => {
    api.routes({ '/api/products/*': response })

    const { hasVariants } = await useProductVariants(102, 7)

    expect(hasVariants.value).toBe(expected)
  })

  it('has no selection when the viewed product is not in its own group', async () => {
    const { currentVariant, currentValueFor } = await useProductVariants(999, 7)

    expect(currentVariant.value).toBeUndefined()
    expect(currentValueFor(COLOUR)).toBeUndefined()
  })
})
