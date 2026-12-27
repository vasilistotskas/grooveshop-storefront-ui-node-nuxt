/**
 * Tests for the "new address" page body (app/components/Storefront/Account/AddressNew.vue),
 * run over both trees: the form's logic is `useAddressForm`'s.
 *
 * Covers the address-book rules that changed for BoxNow Cyprus:
 *   - Countries are fetched with ``homeDelivery: true`` — a country no
 *     home delivery of the store reaches (a lockers-only one included)
 *     can't be picked for an address (django-api #222).
 *   - The region field's required/disabled state follows the selected
 *     country's ``hasRegions``.
 *   - The phone field is the flag picker: it follows the form's own
 *     country field until a phone country is picked, and the form
 *     submits E.164.
 *   - Country comes before the street, with autofill tokens on the selects.
 *
 * ``registerEndpoint`` intercepts these — the page uses ``useApi``,
 * which transports through Nuxt's own ``$fetch`` (unlike composables
 * calling ``$api``/raw ``$fetch`` directly, which bypass it).
 */

import { describe, it, expect, beforeEach, onTestFinished, vi } from 'vitest'
import { mountSuspended, registerEndpoint, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { getQuery } from 'h3'
import NewAddressPage from '~/components/Storefront/Account/AddressNew.vue'
import WebsideNewAddressPage from '~/components/variants/webside/Storefront/Account/AddressNew.vue'
import streetSource from '~/components/Form/StreetInput.vue?raw'
import { makeCountry } from '~~/test/fixtures/country'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { autofill } from '~~/test/helpers/textEntry'
import { drawnByTheServer } from '~~/test/helpers/hydration'
import { trees } from '~~/test/helpers/trees'

const STREET = componentTexts(streetSource, 'StreetInput.vue')
const GR = makeCountry()
const CY = makeCountry({
  alpha2: 'CY',
  alpha3: 'CYP',
  isoCc: 196,
  phoneCode: 357,
  sortOrder: 2,
  translations: { el: { name: 'Κύπρος' }, en: { name: 'Cyprus' } },
  postalCodePattern: '\\d{4}',
  postalCodeExample: '1010',
  phoneMetadata: {
    nationalNumberPattern: '(?:[279]\\d|[58]0)\\d{6}',
    possibleLengths: [8],
    nationalPrefixForParsing: null,
    exampleMobile: '96123456',
  },
})
/** A country with no regions, postal-code rule or phone metadata. */
const REGIONLESS = makeCountry({
  alpha2: 'XX',
  alpha3: 'XXX',
  isoCc: null,
  phoneCode: 999,
  sortOrder: 3,
  translations: { el: { name: 'Xland' } },
  hasRegions: false,
  postalCodePattern: undefined,
  postalCodeExample: undefined,
  phoneMetadata: null,
})

const { mockApi, toastAdd, navigateToMock } = vi.hoisted(() => ({ mockApi: vi.fn(), toastAdd: vi.fn(), navigateToMock: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('navigateTo', () => navigateToMock)
// The submit goes through `$api`; reads go through `useApi` (registerEndpoint).
mockNuxtImport('$api', () => mockApi)

// A complete, valid address (country / region / phone set per test).
const VALID = {
  title: 'Home',
  firstName: 'Test',
  lastName: 'User',
  street: 'Main St',
  streetNumber: '1',
  city: 'Athens',
  zipcode: '151 24',
  region: 'ATTIKI',
  isMain: false,
}

let countriesResponse: unknown = { count: 1, next: null, previous: null, results: [GR] }
/** The `country` of every regions request, in order. */
let regionRequests: unknown[] = []

beforeEach(() => {
  // useApi caches by its fixed 'countries' key across calls within the
  // same Nuxt app instance — without clearing, a later test's
  // registerEndpoint override never gets fetched.
  clearNuxtData()
  countriesResponse = { count: 1, next: null, previous: null, results: [GR] }
  registerEndpoint('/api/countries', () => countriesResponse)
  regionRequests = []
  registerEndpoint('/api/regions', (event) => {
    const country = getQuery(event).country
    regionRequests.push(country)
    if (country === 'GR') {
      return { count: 1, next: null, previous: null, results: [{ alpha: 'ATTIKI', translations: { el: { name: 'Αττική' } } }] }
    }
    if (country === 'CY') {
      return { count: 1, next: null, previous: null, results: [{ alpha: 'CY-01', translations: { el: { name: 'Λευκωσία' } } }] }
    }
    return { count: 0, next: null, previous: null, results: [] }
  })
})

describe.each(trees(NewAddressPage, WebsideNewAddressPage))('$tree account/addresses/new', ({ C }) => {
  it('asks for no regions before a country is picked, then once per country', async () => {
    const wrapper = await mountSuspended(C)
    await flushPromises()
    expect(regionRequests).toEqual([])

    const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
    vm.state.country = 'GR'
    await flushPromises()

    expect(regionRequests).toEqual(['GR'])
  })

  // storefront #771: the server's form is live HTML until its scripts have run.
  it('keeps and saves what was filled in before the page hydrated', async () => {
    const values = { title: 'Σπίτι', firstName: 'Μαρία', lastName: 'Παππά', street: 'Ερμού 12', city: 'Πάτρα', zipcode: '262 21', phone: '6912345678', notes: 'Δεύτερος όροφος' }
    const page = await drawnByTheServer(C)
    onTestFinished(() => page.remove())
    for (const [name, value] of Object.entries(values)) page.field(name).value = value

    await page.takeOver()

    expect(Object.fromEntries(Object.keys(values).map(name => [name, page.field(name).value]))).toEqual(values)
    // The selects are no text field: chosen once the page is live.
    for (const [autocomplete, choice] of [['country', 'GR'], ['address-level1', 'ATTIKI']]) {
      // The region's options arrive once the country is chosen.
      const option = await vi.waitFor(() => {
        const found = page.container.querySelector<HTMLOptionElement>(`select[autocomplete="${autocomplete}"] option[value="${choice}"]`)
        expect(found).not.toBeNull()
        return found!
      })
      const select = option.closest('select')!
      select.value = choice!
      // A browser's autofill fires both on a select.
      select.dispatchEvent(new Event('input', { bubbles: true }))
      select.dispatchEvent(new Event('change', { bubbles: true }))
      await flushPromises()
    }
    await page.submit()
    expect(mockApi.mock.calls.at(-1)?.[1]?.body).toMatchObject({ ...values, street: 'Ερμού', streetNumber: '12', phone: '+306912345678', country: 'GR', region: 'ATTIKI' })
  })

  it('fetches the countries a home delivery reaches', async () => {
    let capturedQuery: Record<string, unknown> | undefined
    registerEndpoint('/api/countries', (event) => {
      // The phone picker reads the unpaginated list from the same route.
      if (getQuery(event).homeDelivery) capturedQuery = getQuery(event)
      return countriesResponse
    })

    await mountSuspended(C)

    expect(capturedQuery).toMatchObject({ homeDelivery: 'true' })
  })

  describe('phone flag picker', () => {
    async function mountWithCountry(alpha2 = 'GR') {
      const wrapper = await mountSuspended(C)
      await flushPromises()
      const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
      vm.state.country = alpha2
      await flushPromises()
      return { wrapper, vm }
    }

    it('follows the form country: its flag on the picker, its code before the digits', async () => {
      const { wrapper } = await mountWithCountry('GR')

      const picker = wrapper.findComponent({ name: 'USelectMenu', props: undefined })
      expect(wrapper.html()).toContain('Κωδικός χώρας τηλεφώνου: Ελλάδα (+30)')
      const phone = wrapper.find('input[type="tel"]')
      expect(phone.attributes('autocomplete')).toBe('tel')
      expect(phone.attributes('placeholder')).toBe('6912345678')
      expect(phone.element.parentElement!.querySelector('span.absolute')!.textContent).toContain('+30')
      expect(picker.exists()).toBe(true)
    })

    it('stores E.164 built from the picked country and the digits', async () => {
      const { wrapper, vm } = await mountWithCountry('GR')

      await wrapper.find('input[type="tel"]').setValue('6912345678')
      await flushPromises()

      expect(vm.state.phone).toBe('+306912345678')
    })

    it('parses a saved E.164 into the picker and the digits', async () => {
      countriesResponse = { count: 2, next: null, previous: null, results: [GR, CY] }
      registerEndpoint('/api/countries', () => countriesResponse)
      const { wrapper, vm } = await mountWithCountry('GR')

      vm.state.phone = '+35796123456'
      await flushPromises()

      expect(wrapper.find<HTMLInputElement>('input[type="tel"]').element.value).toBe('96123456')
      expect(wrapper.html()).toContain('Κωδικός χώρας τηλεφώνου: Κύπρος')
    })

    it('validates against the picked phone country, not the form country', async () => {
      countriesResponse = { count: 2, next: null, previous: null, results: [GR, CY] }
      registerEndpoint('/api/countries', () => countriesResponse)
      const { wrapper, vm } = await mountWithCountry('CY')
      mockApi.mockReset().mockResolvedValue({})
      const saves = () => mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses')
      const phoneError = useNuxtApp().$i18n.t('validation.phone.invalid_example', { example: '6912345678' })
      // A complete Cypriot address: CY postcode and district.
      Object.assign(vm.state, VALID, { country: 'CY', zipcode: '1010', city: 'Λευκωσία', region: 'CY-01' })
      await flushPromises()

      // A well-formed E.164 that no Greek number matches: judged by the
      // picked +30's own rules (not the generic foreign check the form
      // country would apply), and the message names a GREEK example.
      await wrapper.find('input[type="tel"]').setValue('+30 1234567890')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(saves()).toEqual([])
      expect(wrapper.text()).toContain(phoneError)

      // A Greek mobile on a Cypriot address: +30 picked, checked against GR.
      await wrapper.find('input[type="tel"]').setValue('+30 6912345678')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.text()).not.toContain(phoneError)
      expect(saves()).toHaveLength(1)
      expect(saves()[0]![1].body).toMatchObject({ country: 'CY', phone: '+306912345678' })
    })

    it('submits the E.164 the field built', async () => {
      const { wrapper, vm } = await mountWithCountry('GR')
      mockApi.mockReset().mockResolvedValue({})

      Object.assign(vm.state, VALID, { country: 'GR', region: 'ATTIKI' })
      await wrapper.find('input[type="tel"]').setValue('6912345678')
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses')
      expect(call?.[1]?.body.phone).toBe('+306912345678')
    })
  })

  describe('country first, with autofill tokens', () => {
    it('lists the country field before the street', async () => {
      const wrapper = await mountSuspended(C)
      await flushPromises()

      const names = wrapper.findAll('[name]').map(element => element.attributes('name'))
      expect(names.indexOf('country')).toBeGreaterThan(-1)
      expect(names.indexOf('country')).toBeLessThan(names.indexOf('street'))
    })

    it('puts autocomplete="country" and "address-level1" on native selects autofill can fill', async () => {
      const wrapper = await mountSuspended(C)
      await flushPromises()
      const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
      vm.state.country = 'GR'
      await flushPromises()

      // A combobox button ignores `autocomplete`; USelect's hidden native
      // <select> does not.
      expect(wrapper.find('select[autocomplete="country"]').exists()).toBe(true)
      expect(wrapper.find('select[autocomplete="address-level1"]').exists()).toBe(true)
      expect(wrapper.find('button[autocomplete]').exists()).toBe(false)
      // USelect is not full-width by default (unlike the inputs beside it).
      for (const label of ['Χώρα', 'Περιφέρεια']) {
        expect(wrapper.find(`button[aria-label^="${label}"]`).classes()).toContain('w-full')
      }
    })

    it('renders the phone field at the same size as the other inputs', async () => {
      const wrapper = await mountSuspended(C)
      await flushPromises()

      const heightClasses = (input: { classes: () => string[] }) => input.classes().filter(name => /^(?:py|px|text)-/.test(name)).sort()
      const phone = wrapper.find('input[type="tel"]')
      const street = wrapper.find('input[autocomplete="address-line1"]')
      expect(heightClasses(phone)).toEqual(heightClasses(street).filter(name => !name.startsWith('ps-')))
      // The picker button matches the input's vertical padding too.
      const picker = wrapper.findComponent({ name: 'USelectMenu' }).find('button')
      expect(heightClasses(picker).filter(name => name.startsWith('py-'))).toEqual(heightClasses(phone).filter(name => name.startsWith('py-')))
    })
  })

  // Zod stops at a field never filled in, unless the form's own rules say otherwise.
  describe('what is wrong is said at every field at once', () => {
    /** Submits an address of Greece with only its postcode and what `fill` adds; each field's message by its name. */
    async function errorsOf(fill: (wrapper: VueWrapper) => Promise<void> = async () => {}) {
      mockApi.mockReset().mockResolvedValue({})
      const wrapper = await mountSuspended(C)
      await flushPromises()
      await wrapper.get('select[autocomplete="country"]').setValue('GR')
      await wrapper.get('input[name="zipcode"]').setValue('15')
      await fill(wrapper)
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(mockApi).not.toHaveBeenCalled()
      return Object.fromEntries(wrapper.findAllComponents({ name: 'UFormField' })
        .filter(field => field.find('[data-slot="error"]').exists())
        .map(field => [field.props('name'), field.get('[data-slot="error"]').text()]))
    }
    const t = (key: string, params: Record<string, unknown> = {}) => useNuxtApp().$i18n.t(key, params)
    const untouched = () => Object.fromEntries(['title', 'firstName', 'lastName', 'street', 'city', 'region'].map(name => [name, t('validation.required')]))

    it('with a wrong postcode and a wrong phone among fields left empty', async () => {
      expect(await errorsOf(wrapper => wrapper.get('input[type="tel"]').setValue('123'))).toEqual({
        ...untouched(),
        zipcode: t('validation.zipcode.invalid_example', { example: GR.postalCodeExample }),
        phone: t('validation.phone.invalid_example', { example: GR.phoneMetadata!.exampleMobile }),
      })
    })

    it('with a phone left empty too, which is asked for and not called wrong', async () => {
      expect(await errorsOf()).toEqual({
        ...untouched(),
        zipcode: t('validation.zipcode.invalid_example', { example: GR.postalCodeExample }),
        phone: t('validation.required'),
      })
    })

    it('with one message for each field nobody touched, the postcode too', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const wrapper = await mountSuspended(C)
      await flushPromises()
      await wrapper.get('select[autocomplete="country"]').setValue('GR')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const form = wrapper.findComponent({ name: 'UForm' }).vm as unknown as { getErrors: () => { name?: string, message: string }[] }
      const names = ['title', 'firstName', 'lastName', 'street', 'streetNumber', 'city', 'zipcode', 'phone', 'region']
      expect(form.getErrors().map(({ name, message }) => [name, message])).toEqual(names.map(name => [name, t('validation.required')]))
    })

    it('with a street that has no number, asked for in the street\'s own field', async () => {
      const errors = await errorsOf(wrapper => autofill(wrapper.get('input[name="street"]'), 'Πλατεία Χωριού'))

      expect(errors).toEqual({
        ...untouched(),
        street: STREET.t('number_missing'),
        zipcode: t('validation.zipcode.invalid_example', { example: GR.postalCodeExample }),
        phone: t('validation.required'),
      })
    })
  })

  // storefront #767: one field on the page, the two the API keeps in the request.
  describe('the street and its number', () => {
    async function saveWith(line: string, answer: (wrapper: VueWrapper) => Promise<void> = async () => {}) {
      mockApi.mockReset().mockResolvedValue({})
      const wrapper = await mountSuspended(C)
      await flushPromises()
      await wrapper.get('select[autocomplete="country"]').setValue('GR')
      const region = wrapper.get('select[autocomplete="address-level1"]')
      await vi.waitFor(() => expect(region.find('option[value="ATTIKI"]').exists()).toBe(true))
      await region.setValue('ATTIKI')
      for (const name of ['title', 'firstName', 'lastName', 'city', 'zipcode'] as const) await wrapper.get(`input[name="${name}"]`).setValue(VALID[name])
      await wrapper.find('input[type="tel"]').setValue('6912345678')
      await autofill(wrapper.get('input[name="street"]'), line)
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      await answer(wrapper)
      return { wrapper, saved: mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses').map(([, options]) => options.body) }
    }

    it('are typed in one field and saved apart', async () => {
      const { wrapper, saved } = await saveWith('Ερμού 12Α')

      expect(wrapper.find('input[name="streetNumber"]').exists()).toBe(false)
      expect(saved).toEqual([expect.objectContaining({ street: 'Ερμού', streetNumber: '12Α' })])
    })

    it('put what follows the number on the address line 2', async () => {
      const { saved } = await saveWith('Ερμού 12, 2ος όροφος')

      expect(saved).toEqual([expect.objectContaining({ street: 'Ερμού', streetNumber: '12', addressLine2: '2ος όροφος' })])
    })

    it('ask for a number that cannot be found, and save the street once it is said to have none', async () => {
      const { saved } = await saveWith('Πλατεία Χωριού', async (wrapper) => {
        expect(mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses')).toEqual([])
        expect(wrapper.text()).toContain(STREET.t('number_missing'))

        const noNumber = wrapper.findAll('label').find(label => label.text() === STREET.t('no_number'))!
        await wrapper.get(`[id="${noNumber.attributes('for')}"]`).trigger('click')
        await wrapper.find('form').trigger('submit')
        await flushPromises()
      })

      expect(saved).toEqual([expect.objectContaining({ street: 'Πλατεία Χωριού', streetNumber: NO_STREET_NUMBER })])
    })
  })

  describe('region field follows Country.hasRegions', () => {
    it('renders, required, for a country with regions (GR)', async () => {
      const wrapper = await mountSuspended(C)
      await flushPromises()
      const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
      vm.state.country = 'GR'
      await flushPromises()

      const regionLabel = wrapper.findAll('label').find(l => l.text().includes('Περιφέρεια'))
      expect(regionLabel).toBeDefined()
      expect(regionLabel?.classes().join(' ')).toContain('after:content-[\'*\']')
    })

    // storefront #770: the region is required, so an empty list is a dead end.
    it('asks for the regions again when they could not be read', async () => {
      const removeFailure = registerEndpoint('/api/regions', failWith(503))
      const wrapper = await mountSuspended(C)
      await flushPromises()
      await wrapper.get('select[autocomplete="country"]').setValue('GR')
      const notice = await vi.waitFor(() => wrapper.get('[role="alert"]'))
      expect(notice.text()).toContain('Η λίστα δεν φορτώθηκε.')

      removeFailure()
      await notice.get('button').trigger('click')

      await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(false))
      const options = wrapper.findAll<HTMLOptionElement>('select[autocomplete="address-level1"] option')
      expect(options.map(option => option.element.value)).toEqual(['', 'ATTIKI'])
    })

    it('is not rendered at all once a regionless country is selected', async () => {
      countriesResponse = { count: 2, next: null, previous: null, results: [GR, REGIONLESS] }
      registerEndpoint('/api/countries', () => countriesResponse)

      const wrapper = await mountSuspended(C)
      await flushPromises()

      const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
      vm.state.country = 'XX'
      await flushPromises()

      const regionLabel = wrapper.findAll('label').find(l => l.text().includes('Περιφέρεια'))
      expect(regionLabel).toBeUndefined()
    })
  })
  describe('saving', () => {
    async function submitValid(wrapper: Awaited<ReturnType<typeof mountSuspended>>) {
      const vm = wrapper.vm as unknown as { state: Record<string, unknown> }
      vm.state.country = 'GR'
      await flushPromises()
      Object.assign(vm.state, VALID, { country: 'GR', region: 'ATTIKI', zipcode: '  151   24 ' })
      await wrapper.find('input[type="tel"]').setValue('6912345678')
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()
    }

    it('creates the address with its postcode trimmed and its spaces collapsed, says so and goes back to the addresses', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const wrapper = await mountSuspended(C)
      await flushPromises()

      await submitValid(wrapper)

      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses')
      expect(call?.[1]).toMatchObject({ method: 'POST', body: { title: 'Home', zipcode: '151 24' } })
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
      expect(navigateToMock).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-addresses'))
    })

    // django-api #769: the saved address keeps what its street line leaves out.
    it('saves the address line 2 typed in its own optional field', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const wrapper = await mountSuspended(C)
      await flushPromises()
      const line2 = wrapper.find('input[autocomplete="address-line2"]')
      expect(line2.attributes('required')).toBeUndefined()

      await line2.setValue('3ος όροφος, διαμ. 5')
      await submitValid(wrapper)

      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses')
      expect(call?.[1]).toMatchObject({ method: 'POST', body: { addressLine2: '3ος όροφος, διαμ. 5' } })
    })

    it('puts the field errors Django names under their inputs and stays', async () => {
      mockApi.mockReset().mockImplementation(failWith(400, { fields: { title: [{ message: 'Ο τίτλος υπάρχει ήδη.', code: 'unique' }] } }))
      const wrapper = await mountSuspended(C)
      await flushPromises()

      await submitValid(wrapper)

      expect(wrapper.text()).toContain('Ο τίτλος υπάρχει ήδη.')
      expect(navigateToMock).not.toHaveBeenCalled()
    })

    it('tells a refusal that names no field in a toast, with the reason Django gives', async () => {
      mockApi.mockReset().mockImplementation(failWith(403, { detail: 'Πολλές διευθύνσεις.' }))
      const wrapper = await mountSuspended(C)
      await flushPromises()

      await submitValid(wrapper)

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error', description: 'Πολλές διευθύνσεις.' }))
    })
  })
})
