import { afterEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { ReferenceUnitEnum } from '~~/shared/openapi/types.gen'
import PricePerUnit from '~/components/Product/PricePerUnit.vue'

const plain = (text: string) => text.replaceAll('\u00A0', ' ').trim()

/** What the eye sees, and what a screen reader says in its place. */
async function read(props: { amount: number, per: ReferenceUnitEnum, priorAmount?: number }) {
  const wrapper = await mountSuspended(PricePerUnit, { props, attrs: { class: 'text-lg' }, route: false })
  const texts = (selector: string) => wrapper.findAll(selector).map(element => plain(element.text()))
  return { wrapper, seen: texts('[aria-hidden="true"]'), said: texts('.sr-only') }
}

describe('Product/PricePerUnit', () => {
  afterEach(() => useNuxtApp().$i18n.setLocale('el'))

  it.each([
    ['kg', '8,67 €/κιλό', '8,67 ευρώ ανά κιλό'],
    ['l', '8,67 €/λίτρο', '8,67 ευρώ ανά λίτρο'],
    ['m', '8,67 €/μέτρο', '8,67 ευρώ ανά μέτρο'],
    ['m2', '8,67 €/m²', '8,67 ευρώ ανά τετραγωνικό μέτρο'],
    ['m3', '8,67 €/m³', '8,67 ευρώ ανά κυβικό μέτρο'],
    ['wash', '8,67 €/πλύση', '8,67 ευρώ ανά πλύση'],
    ['dose', '8,67 €/δόση', '8,67 ευρώ ανά δόση'],
    ['piece', '8,67 €/τεμάχιο', '8,67 ευρώ ανά τεμάχιο'],
  ] as const)('writes the price of one %s in Greek, and says it in words', async (per, short, words) => {
    const { seen, said } = await read({ amount: 8.67, per })

    expect(seen).toEqual([short])
    expect(said).toEqual([words])
  })

  it.each([
    ['kg', '€8.67/kg', '8.67 euros per kilogram'],
    ['l', '€8.67/litre', '8.67 euros per litre'],
    ['m', '€8.67/metre', '8.67 euros per metre'],
    ['m2', '€8.67/m²', '8.67 euros per square metre'],
    ['m3', '€8.67/m³', '8.67 euros per cubic metre'],
    ['wash', '€8.67/wash', '8.67 euros per wash'],
    ['dose', '€8.67/dose', '8.67 euros per dose'],
    ['piece', '€8.67/piece', '8.67 euros per piece'],
  ] as const)('writes the price of one %s in English, and says it in words', async (per, short, words) => {
    await useNuxtApp().$i18n.setLocale('en')
    const { seen, said } = await read({ amount: 8.67, per })

    expect(seen).toEqual([short])
    expect(said).toEqual([words])
  })

  it('keeps two decimals, which the law asks for', async () => {
    const { seen, said } = await read({ amount: 8, per: 'kg' })

    expect(seen).toEqual(['8,00 €/κιλό'])
    expect(said).toEqual(['8,00 ευρώ ανά κιλό'])
  })

  it('strikes the price per unit from before a reduction, and says which is which', async () => {
    const { wrapper, seen, said } = await read({ amount: 8.67, priorAmount: 10, per: 'l' })

    expect(plain(wrapper.get('s').text())).toBe('10,00 €/λίτρο')
    expect(seen).toEqual(['8,67 €/λίτρο', '10,00 €/λίτρο'])
    expect(said).toEqual(['8,67 ευρώ ανά λίτρο', 'αντί για 10,00 ευρώ ανά λίτρο'])
  })

  // The classes are the contract: the law has it in bold and as large as the price.
  it('is bold, in the size its caller gives the price', async () => {
    const { wrapper } = await read({ amount: 8.67, per: 'l' })

    expect(wrapper.get('[data-slot="price-per-unit"]').classes()).toEqual(expect.arrayContaining(['font-bold', 'text-lg']))
  })
})
