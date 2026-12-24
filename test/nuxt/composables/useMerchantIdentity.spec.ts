import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent } from 'vue'

/**
 * Behaviour of the published seller identity, driven through the real
 * endpoint rather than asserted against source strings.
 *
 * The case that matters is the half-filled one. `INVOICE_SELLER_NAME`
 * is populated on stores that have done nothing about disclosure — it
 * is filled in for invoicing — so "has a name" is NOT the same as "has
 * something to publish". Production carried exactly a name and nothing
 * else, which under the first version of this composable would have put
 * a lone company name in an <address> block: no legal form, no seat, no
 * GEMI, no VAT id. That discloses nothing a shopper cannot read off the
 * site and looks like a bug.
 */

const EMPTY = {
  name: '',
  distinctiveTitle: '',
  legalForm: '',
  vatId: '',
  taxOffice: '',
  registrationNumber: '',
  businessActivity: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  postalCode: '',
  country: '',
  phone: '',
  email: '',
  inLiquidation: false,
  missingFields: [],
  isComplete: false,
}

let payload: Record<string, unknown> = { ...EMPTY }

registerEndpoint('/api/tenant/legal-identity', () => payload)

async function load(overrides: Record<string, unknown>) {
  payload = { ...EMPTY, ...overrides }
  // The composable pins a fixed useFetch key, so without clearing it the
  // first payload is cached and every later case silently asserts
  // against it — which is how the first draft of this file "passed" the
  // three cases that expect false and failed the rest.
  clearNuxtData('tenant-legal-identity')
  // The composable reads the page's language, so it is called where its callers call it: in a component's setup.
  let result!: ReturnType<typeof useMerchantIdentity>
  await mountSuspended(defineComponent({
    setup() {
      result = useMerchantIdentity()
      return () => null
    },
  }), { route: false })
  // `default: () => null` until the endpoint answers; waiting on it
  // fails loudly if it never does, instead of asserting on the default.
  await vi.waitFor(() => expect(result.identity.value).not.toBeNull(), { interval: 1 })
  return result
}

describe('what counts as having an identity to publish', () => {
  it('a name alone is not a disclosure', async () => {
    const { hasIdentity } = await load({ name: 'Webside' })
    expect(hasIdentity.value).toBe(false)
  })

  it('an identifier with no name is not one either', async () => {
    const { hasIdentity } = await load({ registrationNumber: '123456789000' })
    expect(hasIdentity.value).toBe(false)
  })

  it.each([
    ['a GEMI number', { registrationNumber: '123456789000' }],
    ['a VAT id', { vatId: 'EL999999999' }],
    ['a street', { addressLine1: 'Ermou 1' }],
    ['a city', { city: 'Θεσσαλονίκη' }],
  ])('a name plus %s is', async (_label, extra) => {
    const { hasIdentity } = await load({ name: 'Acme', ...extra })
    expect(hasIdentity.value).toBe(true)
  })

  it('nothing at all renders nothing', async () => {
    const { hasIdentity } = await load({})
    expect(hasIdentity.value).toBe(false)
  })
})

describe('the legal form is not repeated', () => {
  it('appends it when the name omits it', async () => {
    const { legalName } = await load({ name: 'Acme', legalForm: 'ΙΚΕ', city: 'Αθήνα' })
    expect(legalName.value).toBe('Acme ΙΚΕ')
  })

  it('leaves the name alone when it already carries the form', async () => {
    // Merchants routinely type it in; appending again reads as a typo
    // on their own company name.
    const { legalName } = await load({
      name: 'Acme MON IKE',
      legalForm: 'IKE',
      city: 'Αθήνα',
    })
    expect(legalName.value).toBe('Acme MON IKE')
  })

  it('does not take an abbreviation inside another word for the form', async () => {
    const { legalName } = await load({
      name: 'BIKE Shop',
      legalForm: 'Private Company (IKE)',
      city: 'Αθήνα',
    })
    expect(legalName.value).toBe('BIKE Shop Private Company (IKE)')
  })

  it('matches case-insensitively in Greek', async () => {
    const { legalName } = await load({
      name: 'ΑΚΜΗ ΙΚΕ',
      legalForm: 'ικε',
      city: 'Αθήνα',
    })
    expect(legalName.value).toBe('ΑΚΜΗ ΙΚΕ')
  })
})

describe('the legal form listed with an abbreviation is not repeated', () => {
  const FORM = 'Ετερόρρυθμη Εταιρεία (Ε.Ε.)'

  it('leaves a name that already ends in the abbreviation', async () => {
    // The webside seller: the abbreviation sits inside the name twice,
    // and the whole form used to be appended after it.
    const name = 'ΚΑΛΑΙΤΖΗ ΑΝΑΣΤΑΣΙΑ & ΣΙΑ Ε.Ε. (ΑΓΟΡΑ ΕΞΠΡΕΣΣ Ε.Ε.)'
    const { legalName } = await load({ name, legalForm: FORM, city: 'Αθήνα' })
    expect(legalName.value).toBe(name)
  })

  it('leaves a name that spells the whole form out', async () => {
    const name = 'Acme Ετερόρρυθμη Εταιρεία (Ε.Ε.)'
    const { legalName } = await load({ name, legalForm: FORM, city: 'Αθήνα' })
    expect(legalName.value).toBe(name)
  })

  it('appends the form to a name without its abbreviation', async () => {
    const { legalName } = await load({ name: 'Acme', legalForm: FORM, city: 'Αθήνα' })
    expect(legalName.value).toBe(`Acme ${FORM}`)
  })
})

describe('the registered seat reads as one line', () => {
  it('joins street, postcode, city and country', async () => {
    const { registeredSeat } = await load({
      name: 'Acme',
      addressLine1: 'Ερμού 1',
      addressLine2: 'Όροφος 2',
      postalCode: '10563',
      city: 'Αθήνα',
      country: 'Ελλάδα',
    })
    expect(registeredSeat.value).toBe('Ερμού 1, Όροφος 2, 10563 Αθήνα, Ελλάδα')
  })

  it('names the country whose code the setting holds, in the page\'s language', async () => {
    const { registeredSeat } = await load({ name: 'Acme', city: 'Αθήνα', country: 'GR' })
    expect(registeredSeat.value).toBe('Αθήνα, Ελλάδα')
  })

  it('does not leave stray separators when parts are missing', async () => {
    const { registeredSeat } = await load({
      name: 'Acme',
      city: 'Αθήνα',
    })
    expect(registeredSeat.value).toBe('Αθήνα')
  })
})
