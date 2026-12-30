import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import type { FormError } from '@nuxt/ui'
import { defineComponent, effectScope, h, reactive } from 'vue'
import { UForm } from '#components'
import DeliveryAddress from '~/components/Checkout/DeliveryAddress.vue'
import WebsideDeliveryAddress from '~/components/variants/webside/Checkout/DeliveryAddress.vue'
import { makeCheckoutForm } from '~~/test/fixtures/checkoutForm'
import { makeCountry } from '~~/test/fixtures/country'
import { makeRegion } from '~~/test/fixtures/shippingPolicy'
import { autofill, leave, typeText } from '~~/test/helpers/textEntry'
import { trees } from '~~/test/helpers/trees'

/**
 * The address a home delivery goes to, on the delivery step (#767: a
 * pickup order is delivered to the point and asks for none of it).
 *
 * Prod order #316 put a postcode in a field of the street number's own. The
 * street and its number are one field now (`Form/StreetInput.spec.ts`), and
 * the postcode placeholder shows the selected country's format. Both trees gate the ACS address chip on Greece and on `acsEnabled` (a
 * tenant without an ACS contract only ever gets 503s from the proxy).
 */

registerEndpoint('/api/texts/overrides', () => ({}))
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)

const GREECE = makeCountry()
/** A country without regions: the region field reads `hasRegions`. */
const CYPRUS = makeCountry({
  alpha2: 'CY',
  alpha3: 'CYP',
  isoCc: 196,
  phoneCode: 357,
  postalCodePattern: String.raw`\d{4}`,
  postalCodeExample: '1010',
  hasRegions: false,
  sortOrder: 2,
  translations: { el: { name: 'Κύπρος' }, en: { name: 'Cyprus' } },
})

// The bootstrap plugin chain calls useUserSession too, so the mock
// carries its whole surface.
const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<unknown>(null), session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const t = (key: string, params: Record<string, unknown> = {}): string => useNuxtApp().$i18n.t(key, params)

/** A checkbox by its visible label (UCheckbox: `<label for>` → `role="checkbox"` button). */
function checkbox(wrapper: VueWrapper, label: string) {
  const labelEl = wrapper.findAll('label').find(l => l.text() === label)
  if (!labelEl) throw new Error(`no checkbox "${label}"`)
  return wrapper.find(`[role="checkbox"][id="${labelEl.attributes('for')}"]`)
}

function hasField(wrapper: VueWrapper, name: string): boolean {
  return wrapper.find(`[name="${name}"]`).exists()
}

function makeFormState(overrides: Partial<CheckoutFormState> = {}) {
  return reactive(makeCheckoutForm({
    street: '',
    streetNumber: '',
    zipcode: '',
    city: '',
    region: '',
    country: 'GR',
    ...overrides,
  }))
}

function makeProps(overrides: Record<string, unknown> = {}) {
  return {
    formState: makeFormState(),
    regionOptions: [],
    mode: 'new' as const,
    postcodeExample: '151 24',
    acsEnabled: true,
    ...overrides,
  }
}

describe.each(trees(DeliveryAddress, WebsideDeliveryAddress))('$tree Checkout/DeliveryAddress', ({ tree, C, own }) => {
  beforeEach(() => {
    session.loggedIn.value = false
  })

  // Inside a form, as the delivery step renders it: a select draws its
  // native control (the one autofill reads) only within one.
  const mount = (overrides: Record<string, unknown> = {}, stubs: Record<string, boolean> = {}, validate?: () => FormError[]) => {
    const props = makeProps(overrides)
    const InStep = defineComponent({
      setup: () => () => h(UForm, { state: props.formState, validate }, { default: () => h(C, props) }),
    })
    return mountSuspended(InStep, { route: false, global: { stubs } })
  }

  describe('address fields', () => {
    it('fills the region in checkout and carries its alpha into the order state', async () => {
      const region = makeRegion()
      clearNuxtData()
      api.routes({
        '/api/countries': { count: 1, results: [GREECE] },
        '/api/regions': { count: 1, results: [region] },
        '/api/pay-way': { count: 0, results: [] },
        '/api/settings/public': { settings: {} },
        '/api/shipping/options': [],
      })
      const scope = effectScope()
      try {
        const { formState, regionOptions } = await scope.run(() => useCheckoutForm())!
        const wrapper = await mount({ formState, selectedCountry: GREECE, regionOptions: regionOptions.value })
        await wrapper.get('input[autocomplete="postal-code"]').setValue(GREECE.postalCodeExample)
        expect(formState.region).toBe(region.alpha)
        expect(formState.regionId).toBe(region.alpha)
        expect(wrapper.get('button[aria-haspopup="listbox"]').text()).toBe(region.translations.el?.name)
      }
      finally {
        scope.stop()
      }
    })

    it('opens a searchable region list', async () => {
      const region = makeRegion()
      const wrapper = await mount({
        selectedCountry: GREECE,
        regionOptions: [{ label: region.translations.el?.name, value: region.alpha }],
      })
      await wrapper.get('button[aria-haspopup="listbox"]').trigger('click')
      await vi.waitFor(() => expect(document.querySelector('[data-slot="input"] input[aria-controls]')).toBeInstanceOf(HTMLInputElement))
      wrapper.unmount()
    })

    // storefront #767: one field on the page, the two the API keeps in the order.
    it('takes the street and its number from one field', async () => {
      const formState = makeFormState()
      const wrapper = await mount({ formState })

      await autofill(wrapper.get('input[name="street"]'), 'Ερμού 12Α')

      expect(formState).toMatchObject({ street: 'Ερμού', streetNumber: '12Α' })
      expect(hasField(wrapper, 'streetNumber')).toBe(false)
    })

    it('puts what follows the number on the second line, before what is there', async () => {
      const formState = makeFormState({ addressLine2: 'κουδούνι Παπαδόπουλος' })
      const wrapper = await mount({ formState }, {}, () => formState.streetNumber ? [] : [{ name: 'streetNumber', message: 'Required' }])

      await autofill(wrapper.get('input[name="street"]'), 'Ερμού 12, 2ος όροφος')
      await flushPromises()

      expect(formState).toMatchObject({ street: 'Ερμού', streetNumber: '12', addressLine2: '2ος όροφος, κουδούνι Παπαδόπουλος' })
      expect(wrapper.get<HTMLInputElement>('input[name="addressLine2"]').element.value).toBe('2ος όροφος, κουδούνι Παπαδόπουλος')
    })

    // The step is drawn anew after a look at the payment.
    it('takes that text back when the shopper returns to the step with another address', async () => {
      const formState = makeFormState({ addressLine2: 'κουδούνι Παπαδόπουλος' })
      const required = () => formState.streetNumber ? [] : [{ name: 'streetNumber', message: 'Required' }]
      const first = await mount({ formState }, {}, required)
      await autofill(first.get('input[name="street"]'), 'Ερμού 12, 2ος όροφος')
      await flushPromises()
      first.unmount()
      expect(formState.addressLine2).toBe('2ος όροφος, κουδούνι Παπαδόπουλος')

      const second = await mount({ formState }, {}, required)
      await autofill(second.get('input[name="street"]'), 'Σταδίου 5')
      await flushPromises()

      expect(formState).toMatchObject({ street: 'Σταδίου', streetNumber: '5', addressLine2: 'κουδούνι Παπαδόπουλος' })
    })

    // The courier's suggestion (`useAcsAddressSuggestion`) moves a floor too.
    it('takes back a text the courier\'s suggestion moved, with another address', async () => {
      const formState = makeFormState({ street: 'Πειραιώς 25 όροφος 3', streetNumber: '25', addressLine2: '' })
      const wrapper = await mount({ formState })
      Object.assign(formState, { street: 'ΠΕΙΡΑΙΩΣ', streetNumber: '25', addressLine2: 'όροφος 3', movedRest: { rest: 'όροφος 3', from: { street: 'ΠΕΙΡΑΙΩΣ', streetNumber: '25' } } })
      await flushPromises()

      await autofill(wrapper.get('input[name="street"]'), 'Σταδίου 5')
      await flushPromises()

      expect(formState).toMatchObject({ street: 'Σταδίου', streetNumber: '5', addressLine2: '' })
    })

    // Tab was on its way to the question under the line, and the answer takes it away.
    it.each([
      ['Tab', true],
      ['a tap elsewhere', false],
    ])('goes on to the second line when a corrected line is left with %s: %s', async (_how, focused) => {
      const formState = makeFormState()
      const wrapper = await mount({ formState }, {}, () => formState.streetNumber ? [] : [{ name: 'streetNumber', message: 'Required' }])
      document.body.append(wrapper.element.parentElement!)
      const street = wrapper.get<HTMLInputElement>('input[name="street"]')
      await autofill(street, '28 Οκτωμβρίου')
      await flushPromises()

      street.element.focus()
      await autofill(street, '')
      await typeText(street, 'Ερμού 12 ορ. 3')
      if (focused) await street.trigger('keydown', { key: 'Tab' })
      await leave(street)
      street.element.blur()
      await vi.waitFor(() => expect(formState.addressLine2).toBe('ορ. 3'))
      await new Promise(resolve => requestAnimationFrame(resolve))

      expect(document.activeElement?.getAttribute('name') ?? null).toBe(focused ? 'addressLine2' : null)
    })

    it('tells the browser what each field of the address is', async () => {
      const wrapper = await mount({ selectedCountry: GREECE, regionOptions: [{ label: 'Αττική', value: 'ATTIKI' }] })

      const tokens = Object.fromEntries(wrapper.findAll('input[name], select[name]').map(el => [el.attributes('name'), el.attributes('autocomplete')]))
      expect(tokens).toEqual({
        street: 'address-line1',
        addressLine2: 'address-line2',
        zipcode: 'postal-code',
        city: 'address-level2',
        region: 'address-level1',
      })
    })

    // django-api #769: what the street line leaves out, optional.
    it('offers an optional address line 2, filled in by autofill', async () => {
      const formState = makeFormState()
      const wrapper = await mount({ formState })

      const line2 = wrapper.get('input[autocomplete="address-line2"]')
      expect(line2.attributes('name')).toBe('addressLine2')
      expect(line2.attributes('required')).toBeUndefined()
      await line2.setValue('3ος όροφος')
      expect(formState.addressLine2).toBe('3ος όροφος')
    })

    it('shows the selected country\'s postcode example as the placeholder', async () => {
      const wrapper = await mount()

      const zipcode = wrapper.find('input[autocomplete="postal-code"]')
      expect(zipcode.attributes('placeholder')).toBe(t('form.zipcode_placeholder', { example: '151 24' }))
    })

    it('lists the street first and the region after the city', async () => {
      const wrapper = await mount({ selectedCountry: GREECE })

      const names = wrapper.findAll('[name]').map(el => el.attributes('name'))
      expect(names[0]).toBe('street')
      expect(names.indexOf('city')).toBeLessThan(names.indexOf('region'))
    })

    it('passes autocomplete="address-level1" to the native region select', async () => {
      const wrapper = await mount({
        selectedCountry: GREECE,
        regionOptions: [{ label: 'Αττική', value: 'ATTIKI' }],
      })

      expect(wrapper.find('select[autocomplete="address-level1"]').exists()).toBe(true)
    })
  })

  describe('region field follows Country.hasRegions', () => {
    it('renders enabled for a country with regions (GR)', async () => {
      const wrapper = await mount({
        selectedCountry: GREECE,
        regionOptions: [{ label: 'Αττική', value: 'ATTIKI' }],
      })

      const regionLabel = wrapper.findAll('label').find(l => l.text() === t('form.region'))
      const regionSelect = wrapper.find(`button[aria-haspopup="listbox"]#${regionLabel!.attributes('for')}`)
      expect(regionSelect.exists()).toBe(true)
      expect(regionSelect.attributes('disabled')).toBeUndefined()
    })

    it('is disabled while the regions have not loaded', async () => {
      const wrapper = await mount({ selectedCountry: GREECE, regionOptions: [] })

      const regionLabel = wrapper.findAll('label').find(l => l.text() === t('form.region'))
      expect(wrapper.find(`button[aria-haspopup="listbox"]#${regionLabel!.attributes('for')}`).attributes()).toHaveProperty('disabled')
    })

    it('is not rendered at all for a country without regions', async () => {
      const wrapper = await mount({ selectedCountry: CYPRUS })

      expect(hasField(wrapper, 'region')).toBe(false)
    })
  })

  describe('the layout (default tree)', () => {
    it.runIf(tree === 'default')('keeps the postcode, city and region on one row, and the postcode and city alone for a country without regions', async () => {
      const withRegions = await mount({ selectedCountry: GREECE, regionOptions: [{ label: 'Αττική', value: 'ATTIKI' }] })
      const zip = (w: VueWrapper) => w.find('input[autocomplete="postal-code"]').element.closest('[class*="md:grid-cols"]')!.className
      expect(zip(withRegions)).toContain('md:grid-cols-3')

      const without = await mount({ selectedCountry: CYPRUS })
      expect(zip(without)).toContain('md:grid-cols-2')
    })

    it.runIf(tree === 'default')('puts the ACS suggestion between the street and the postcode', async () => {
      const wrapper = await mount({ formState: makeFormState({ country: 'GR' }) }, { CheckoutAcsAddressSuggestion: true })
      const order = wrapper.findAll('[name="street"], checkout-acs-address-suggestion-stub, [name="zipcode"]').map(el => el.attributes('name') ?? 'acs')

      expect(order).toEqual(['street', 'acs', 'zipcode'])
    })
  })

  describe('saving the typed address to the address book', () => {
    // The component's own <i18n> block, which the app-level `t` cannot see.
    const saveLabel = () => 'Αποθήκευση της διεύθυνσης στον λογαριασμό μου'

    it('is offered to a signed-in shopper typing a new address, with a name field once ticked', async () => {
      session.loggedIn.value = true
      const formState = makeFormState()
      const wrapper = await mount({ formState })

      await checkbox(wrapper, saveLabel()).trigger('click')

      expect(formState.saveAddress).toBe(true)
      expect(hasField(wrapper, 'addressTitle')).toBe(true)
    })

    it('is not offered to a guest, who has no address book', async () => {
      const wrapper = await mount()

      expect(wrapper.text()).not.toContain(saveLabel())
    })

    it('is not offered for an address that is already saved', async () => {
      session.loggedIn.value = true
      const wrapper = await mount({ mode: 'saved' })

      expect(wrapper.text()).not.toContain(saveLabel())
    })
  })

  describe('the ACS address suggestion', () => {
    const chipEnabled = async (overrides: Record<string, unknown>) => {
      const wrapper = await mount(overrides, { [own('CheckoutAcsAddressSuggestion')]: true })
      return wrapper.findComponent({ name: own('CheckoutAcsAddressSuggestion') }).props('enabled')
    }

    it('runs for a Greek address', async () => {
      expect(await chipEnabled({ formState: makeFormState({ country: 'GR' }) })).toBe(true)
    })

    it('stays off outside Greece, which ACS does not serve', async () => {
      expect(await chipEnabled({ formState: makeFormState({ country: 'CY' }) })).toBe(false)
    })

    it('stays off for a store without an ACS contract, whose proxy only answers 503', async () => {
      expect(await chipEnabled({ formState: makeFormState({ country: 'GR' }), acsEnabled: false })).toBe(false)
    })
  })
})
