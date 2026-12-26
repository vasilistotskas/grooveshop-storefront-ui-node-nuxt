/**
 * Tests for the "edit address" page body (app/components/Storefront/Account/AddressEdit.vue),
 * run over both trees: the form's logic is `useAddressForm`'s.
 *
 * The saved phone is E.164 and is parsed back into the flag picker plus the
 * national digits; the form validates and submits E.164 against the country
 * picked in the phone field; the country comes before the street with
 * autofill tokens on the selects.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, registerEndpoint, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { getQuery } from 'h3'
import EditAddressPage from '~/components/Storefront/Account/AddressEdit.vue'
import WebsideEditAddressPage from '~/components/variants/webside/Storefront/Account/AddressEdit.vue'
import streetSource from '~/components/Form/StreetInput.vue?raw'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { autofill } from '~~/test/helpers/textEntry'
import { fillBeforeHydration } from '~~/test/helpers/hydration'
import { trees } from '~~/test/helpers/trees'

const { mockApi } = vi.hoisted(() => ({ mockApi: vi.fn() }))
mockNuxtImport('$api', () => mockApi)
const { toastAdd, navigateToMock } = vi.hoisted(() => ({ toastAdd: vi.fn(), navigateToMock: vi.fn() }))
mockNuxtImport('useToast', () => () => ({ add: toastAdd }))
mockNuxtImport('navigateTo', () => navigateToMock)
// The page reads the address id from its route.
mockNuxtImport('useRoute', () => () => ({ params: { id: '5' }, query: {}, path: '/account/addresses/5/edit' }))

function country(alpha2: string, phoneCode: number, el: string, exampleMobile: string, zip: [string, string], phone: [string, number[]]) {
  return {
    alpha2,
    phoneCode,
    translations: { el: { name: el } },
    hasRegions: true,
    postalCodePattern: zip[0],
    postalCodeExample: zip[1],
    phoneMetadata: {
      nationalNumberPattern: phone[0],
      possibleLengths: phone[1],
      nationalPrefixForParsing: null,
      exampleMobile,
    },
  }
}
const GR = country('GR', 30, 'Ελλάδα', '6912345678', ['\\d{3} ?\\d{2}', '151 24'], ['(?:[269]\\d|70)\\d{8}', [10]])
const CY = country('CY', 357, 'Κύπρος', '96123456', ['\\d{4}', '1010'], ['(?:[279]\\d|[58]0)\\d{6}', [8]])

const REGIONLESS = { ...country('XX', 999, 'Xland', '12345678', ['\\d{4}', '1234'], ['\\d{8}', [8]]), hasRegions: false }

let savedPhone = '+35796123456'
let savedStreet: { street: string, streetNumber: string }
let savedDetails: { floor?: string, locationType?: string }
let regionRequests: unknown[] = []

beforeEach(() => {
  savedStreet = { street: 'Main St', streetNumber: '1' }
  savedDetails = {}
  clearNuxtData()
  savedPhone = '+35796123456'
  regionRequests = []
  registerEndpoint('/api/countries', () => ({ count: 3, next: null, previous: null, results: [GR, CY, REGIONLESS] }))
  registerEndpoint('/api/regions', (event) => {
    const { country } = getQuery(event)
    regionRequests.push(country)
    const results = country === 'GR'
      ? [{ alpha: 'ATTIKI', translations: { el: { name: 'Αττική' } } }]
      : country === 'CY'
        ? [{ alpha: 'CY-01', translations: { el: { name: 'Λευκωσία' } } }]
        : []
    return { count: results.length, next: null, previous: null, results }
  })
  registerEndpoint('/api/user/addresses/5', () => ({
    id: 5,
    title: 'Home',
    firstName: 'Test',
    lastName: 'User',
    ...savedStreet,
    ...savedDetails,
    city: 'Athens',
    addressLine2: '3ος όροφος',
    zipcode: '151 24',
    phone: savedPhone,
    country: 'GR',
    region: 'ATTIKI',
    isMain: false,
  }))
})

describe.each(trees(EditAddressPage, WebsideEditAddressPage))('$tree address edit', ({ C }) => {
  async function mountPage() {
    const wrapper = await mountSuspended(C)
    await flushPromises()
    return { wrapper, vm: wrapper.vm as unknown as { state: Record<string, unknown> } }
  }

  // storefront #771: the server's form is live HTML until its scripts have run.
  it('keeps what was typed over the saved address before the page hydrated', async () => {
    // The saved number belongs to the saved line, not to the one typed over it.
    const values = { firstName: 'Μαρία', street: 'Σταδίου 5', city: 'Πάτρα', notes: 'Δεύτερος όροφος' }

    mockApi.mockReset().mockResolvedValue({})

    expect(await fillBeforeHydration(C, values)).toEqual(values)

    const [, sent] = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses/5') ?? []
    expect(sent?.body).toMatchObject({ ...values, street: 'Σταδίου', streetNumber: '5' })
  })

  // storefront #767: one field on the page, the two the API keeps in the request.
  describe('the street and its number', () => {
    async function save(wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper']) {
      mockApi.mockReset().mockResolvedValue({})
      await wrapper.find('input[type="tel"]').setValue('96123456')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      return mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses/5').map(([, options]) => options.body)
    }

    it('put what follows the number on the address line 2, before what was saved there', async () => {
      const { wrapper } = await mountPage()

      await autofill(wrapper.get('input[name="street"]'), 'Ερμού 12, κουδούνι 4')
      await flushPromises()

      expect(await save(wrapper)).toEqual([expect.objectContaining({ street: 'Ερμού', streetNumber: '12', addressLine2: 'κουδούνι 4, 3ος όροφος' })])
    })

    it('open as the one line they make, and are saved as they were when left alone', async () => {
      const { wrapper } = await mountPage()

      expect(wrapper.get<HTMLInputElement>('input[name="street"]').element.value).toBe('Main St 1')
      expect(wrapper.find('input[name="streetNumber"]').exists()).toBe(false)
      expect(await save(wrapper)).toEqual([expect.objectContaining({ street: 'Main St', streetNumber: '1' })])
    })

    it('open with the answer already given for a street that has no number, and are saved so', async () => {
      savedStreet = { street: 'Πλατεία Χωριού', streetNumber: NO_STREET_NUMBER }
      const { wrapper } = await mountPage()

      expect(wrapper.get<HTMLInputElement>('input[name="street"]').element.value).toBe('Πλατεία Χωριού')
      const noNumber = wrapper.findAll('label').find(label => label.text() === componentTexts(streetSource, 'StreetInput.vue').t('no_number'))!
      expect(wrapper.get(`[id="${noNumber.attributes('for')}"]`).attributes('aria-checked')).toBe('true')
      expect(await save(wrapper)).toEqual([expect.objectContaining(savedStreet)])
    })

    it('are saved apart again after an edit', async () => {
      const { wrapper } = await mountPage()

      await autofill(wrapper.get('input[name="street"]'), 'Λεωφ. Κηφισίας 100-102')

      expect(await save(wrapper)).toEqual([expect.objectContaining({ street: 'Λεωφ. Κηφισίας', streetNumber: '100-102' })])
    })
  })

  // django-api #769: the saved line 2 is in its own field, ready to edit.
  it('opens the saved address line 2 in its field', async () => {
    const { wrapper } = await mountPage()

    expect((wrapper.get('input[autocomplete="address-line2"]').element as HTMLInputElement).value).toBe('3ος όροφος')
  })

  describe('account/addresses/[id]/edit phone flag picker', () => {
    it('parses a saved E.164 into the picker country and the national digits', async () => {
      const { wrapper } = await mountPage()

      expect(wrapper.find<HTMLInputElement>('input[type="tel"]').element.value).toBe('96123456')
      expect(wrapper.html()).toContain('Κωδικός χώρας τηλεφώνου: Κύπρος (+357)')
    })

    it('leaves a saved number of the address\'s own country following it', async () => {
      savedPhone = '+306912345678'
      const { wrapper } = await mountPage()

      expect(wrapper.find<HTMLInputElement>('input[type="tel"]').element.value).toBe('6912345678')
      expect(wrapper.html()).toContain('Κωδικός χώρας τηλεφώνου: Ελλάδα (+30)')
    })

    it('submits the E.164 the field built', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()

      await wrapper.find('input[type="tel"]').setValue('+30 6912345678')
      await flushPromises()
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses/5')
      expect(call?.[1]?.body.phone).toBe('+306912345678')
    })

    it('validates against the picked phone country, not the address\'s', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()
      const saves = () => mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses/5')
      const phoneError = useNuxtApp().$i18n.t('validation.phone.invalid_example', { example: '96123456' })

      // The +357 pick from the saved number on a Greek address: a 10-digit
      // Greek mobile is wrong for it, and the message names a Cypriot one.
      await wrapper.find('input[type="tel"]').setValue('6912345678')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(saves()).toEqual([])
      expect(wrapper.text()).toContain(phoneError)

      await wrapper.find('input[type="tel"]').setValue('96123456')
      await wrapper.find('form').trigger('submit')
      await flushPromises()
      expect(wrapper.text()).not.toContain(phoneError)
      expect(saves()).toHaveLength(1)
      expect(saves()[0]![1].body.phone).toBe('+35796123456')
    })
  })

  describe('account/addresses/[id]/edit country first', () => {
    it('lists the country field before the street', async () => {
      const { wrapper } = await mountPage()

      const names = wrapper.findAll('[name]').map(element => element.attributes('name'))
      expect(names.indexOf('country')).toBeGreaterThan(-1)
      expect(names.indexOf('country')).toBeLessThan(names.indexOf('street'))
    })

    it('puts autocomplete="country" and "address-level1" on native selects autofill can fill', async () => {
      const { wrapper } = await mountPage()

      expect(wrapper.find('select[autocomplete="country"]').exists()).toBe(true)
      expect(wrapper.find('select[autocomplete="address-level1"]').exists()).toBe(true)
      expect(wrapper.find('button[autocomplete]').exists()).toBe(false)
      // USelect is not full-width by default (unlike the inputs beside it).
      for (const label of ['Χώρα', 'Περιφέρεια']) {
        expect(wrapper.find(`button[aria-label^="${label}"]`).classes()).toContain('w-full')
      }
    })

    it('renders the phone field at the same size as the other inputs', async () => {
      const { wrapper } = await mountPage()

      const paddingClasses = (input: { classes: () => string[] }) => input.classes().filter(name => /^(?:py|px)-/.test(name)).sort()
      expect(paddingClasses(wrapper.find('input[type="tel"]'))).toEqual(paddingClasses(wrapper.find('input[autocomplete="address-line1"]')))
    })
  })

  describe('account/addresses/[id]/edit region', () => {
    async function pickCountry(wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper'], alpha2: string) {
      await wrapper.find('select[autocomplete="country"]').setValue(alpha2)
      await flushPromises()
    }

    const regionSelect = (wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper']) =>
      wrapper.find<HTMLSelectElement>('select[autocomplete="address-level1"]')

    it('clears the region and loads the regions of the new country when it changes', async () => {
      const { wrapper } = await mountPage()
      expect(regionSelect(wrapper).element.value).toBe('ATTIKI')

      await pickCountry(wrapper, 'CY')

      expect(regionRequests.at(-1)).toBe('CY')
      expect(regionSelect(wrapper).element.value).toBe('')
      await vi.waitFor(() => expect(Array.from(regionSelect(wrapper).element.options, option => option.value)).toEqual(['', 'CY-01']))
      // One request per country: the reactive query refetches by itself,
      // and a manual fetch beside it asked twice.
      expect(regionRequests).toEqual(['GR', 'CY'])
    })

    it('requires a region for a country that has them', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()

      await pickCountry(wrapper, 'CY')
      await wrapper.find('input[autocomplete="postal-code"]').setValue('1010')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses/5')).toEqual([])
      expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('validation.required'))
    })

    it('saves without a region for a country that has none', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()

      await pickCountry(wrapper, 'XX')
      await wrapper.find('input[autocomplete="postal-code"]').setValue('1234')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses/5')
      // Sent empty: left out, Django keeps the old country's region and refuses the address.
      expect(call?.[1]).toMatchObject({ method: 'PUT', body: { country: 'XX', region: null } })
    })
  })

  // Django keeps what a save leaves out, so an emptied field is sent empty.
  describe('emptying the floor and the kind of place', () => {
    it('saves the address without them', async () => {
      savedDetails = { floor: 'THIRD_FLOOR', locationType: 'OFFICE' }
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()
      await wrapper.find('input[type="tel"]').setValue('96123456')

      for (const name of ['Όροφος: 3ος Όροφος', 'Τοποθεσία: Γραφείο']) {
        await wrapper.get(`button[aria-label="${name}"] [data-slot="trailingClear"]`).trigger('click')
      }
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.findAll('[data-slot="error"]').map(error => error.text())).toEqual([])
      const call = mockApi.mock.calls.find(([url]) => url === '/api/user/addresses/5')
      expect(call?.[1]?.body).toMatchObject({ floor: '', locationType: '' })
    })
  })

  describe('saving', () => {
    it('saves, says so and goes back to the addresses', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()

      await wrapper.find('input[type="tel"]').setValue('96123456')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
      expect(navigateToMock).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-addresses'))
    })

    it('puts the field errors Django names under their inputs and stays', async () => {
      mockApi.mockReset().mockImplementation(failWith(400, { fields: { title: [{ message: 'Ο τίτλος υπάρχει ήδη.', code: 'unique' }] } }))
      const { wrapper } = await mountPage()

      await wrapper.find('input[type="tel"]').setValue('96123456')
      await wrapper.find('form').trigger('submit')
      await flushPromises()

      expect(wrapper.text()).toContain('Ο τίτλος υπάρχει ήδη.')
      expect(navigateToMock).not.toHaveBeenCalled()
    })

    it('saves once while a save is in flight', async () => {
      const pending = Promise.withResolvers<object>()
      mockApi.mockReset().mockReturnValue(pending.promise)
      const { wrapper } = await mountPage()

      await wrapper.find('input[type="tel"]').setValue('96123456')
      await wrapper.find('form').trigger('submit')
      await wrapper.find('form').trigger('submit')
      pending.resolve({})
      await flushPromises()

      expect(mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses/5')).toHaveLength(1)
    })
  })

  describe('set as main', () => {
    const mainButton = (wrapper: Awaited<ReturnType<typeof mountPage>>['wrapper']) =>
      wrapper.findAll('button').find(button => button.text() === 'Ορισμός ως κύρια διεύθυνση')!

    it('makes the address the main one, says so and goes back to the addresses', async () => {
      mockApi.mockReset().mockResolvedValue({})
      const { wrapper } = await mountPage()

      await mainButton(wrapper).trigger('click')
      await flushPromises()

      expect(mockApi.mock.calls.filter(([url]) => url === '/api/user/addresses/5/set-main')).toHaveLength(1)
      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'success' }))
      expect(navigateToMock).toHaveBeenCalledExactlyOnceWith(useLocalePath()('account-addresses'))
    })

    it('tells the reason Django gives when it refuses and stays', async () => {
      mockApi.mockReset().mockImplementation(failWith(409, { detail: 'Δεν επιτρέπεται.' }))
      const { wrapper } = await mountPage()

      await mainButton(wrapper).trigger('click')
      await flushPromises()

      expect(toastAdd).toHaveBeenCalledWith(expect.objectContaining({ color: 'error', description: 'Δεν επιτρέπεται.' }))
      expect(navigateToMock).not.toHaveBeenCalled()
    })
  })
})
