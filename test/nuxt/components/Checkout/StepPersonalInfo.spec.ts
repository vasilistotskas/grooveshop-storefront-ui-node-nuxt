import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport, registerEndpoint } from '@nuxt/test-utils/runtime'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { createSSRApp, defineComponent, h, nextTick, reactive, ref, Suspense } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { getQuery, readBody } from 'h3'
import * as z from 'zod'
import StepPersonalInfo from '~/components/Checkout/StepPersonalInfo.vue'
import WebsideStepPersonalInfo from '~/components/variants/webside/Checkout/StepPersonalInfo.vue'
import type { UserAddressDetail } from '~~/shared/openapi/types.gen'
import { FIXTURE_TIMESTAMP, fixtureUuid } from '~~/test/fixtures/product'
import { makeCountry } from '~~/test/fixtures/country'
import { makeCart } from '~~/test/fixtures/cart'
import { checkoutReminderConsentText } from '~~/shared/i18n/checkoutReminderConsent'
import refusalSource from '~/components/MarketingOptOut.vue?raw'
import stepSource from '~/components/Checkout/StepPersonalInfo.vue?raw'
import websideStepSource from '~/components/variants/webside/Checkout/StepPersonalInfo.vue?raw'
import { checkboxLabelled } from '~~/test/helpers/checkbox'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { submitForm } from '~~/test/helpers/form'
import { setTenantPreferences } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * Step 1 of checkout: who the shopper is and which country the order
 * goes to. The address is the delivery step's (`DeliveryAddress`): a
 * pickup order is delivered to the point and takes none of it (#767).
 *
 * Django's field errors from a rejected order land under their own
 * inputs, and a picked saved address that fails checkout's rules opens
 * its fields.
 */

// The phone field recognises a typed `+code` against every dial code.
// `registerEndpoint` answers the real `useApi` → `$fetch` path, so this
// file mocks neither.
const GREECE = makeCountry()
/** A country without regions: the region field reads `hasRegions`. */
const CYPRUS = makeCountry({
  alpha2: 'CY',
  alpha3: 'CYP',
  isoCc: 196,
  phoneCode: 357,
  postalCodePattern: String.raw`\d{4}`,
  postalCodeExample: '1010',
  phoneMetadata: {
    nationalNumberPattern: String.raw`[257-9]\d{7}`,
    possibleLengths: [8],
    nationalPrefixForParsing: null,
    exampleMobile: '96123456',
  },
  hasRegions: false,
  sortOrder: 2,
  translations: { el: { name: 'Κύπρος' }, en: { name: 'Cyprus' } },
})
registerEndpoint('/api/texts/overrides', () => ({}))
registerEndpoint('/api/countries', (event) => {
  const results = getQuery(event).shippable ? [CYPRUS] : [GREECE, CYPRUS]
  return { count: results.length, results }
})
registerEndpoint('/api/regions', () => ({ count: 0, results: [] }))
registerEndpoint('/api/pay-way', () => ({ count: 0, results: [] }))
registerEndpoint('/api/shipping/options', () => [])
registerEndpoint('/api/settings/public', () => ({ settings: {} }))

/** What the reminder box asked of the server. */
const reminder = await vi.hoisted(async () => ({ requests: [] as string[] }))
registerEndpoint('/api/cart/checkout-reminder', {
  method: 'POST',
  handler: async (event) => {
    reminder.requests.push(`POST ${(await readBody<{ email: string }>(event)).email}`)
    return null
  },
})
registerEndpoint('/api/cart/checkout-reminder', {
  method: 'DELETE',
  handler: () => {
    reminder.requests.push('DELETE')
    return null
  },
})

// The bootstrap plugin chain calls useUserSession too, so the mock
// carries its whole surface.
const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<unknown>(null), session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

function makeAddress(id: number): UserAddressDetail {
  return {
    id,
    title: `Διεύθυνση ${id}`,
    firstName: 'Μαρία',
    lastName: 'Παπαδοπούλου',
    street: 'Πατησίων',
    streetNumber: String(id),
    city: 'Αθήνα',
    zipcode: '10434',
    phone: '+306912345678',
    isMain: id === 1,
    user: 1,
    country: 'GR',
    region: 'GR-I',
    shippable: true,
    createdAt: FIXTURE_TIMESTAMP,
    updatedAt: FIXTURE_TIMESTAMP,
    uuid: fixtureUuid(7, id),
  }
}

function makeFormState(overrides: Record<string, unknown> = {}) {
  return reactive<Record<string, any>>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    country: '',
    marketingOptOut: false,
    ...overrides,
  })
}

function makeProps(overrides: Record<string, unknown> = {}) {
  return {
    formState: makeFormState(),
    schema: null,
    countryOptions: [GREECE, CYPRUS].map(country => ({ label: country.translations.el?.name, value: country.alpha2 })),
    mode: 'new' as const,
    ...overrides,
  }
}

/** Each tree's own copy. */
const OWN = {
  default: componentTexts(stepSource, 'StepPersonalInfo.vue'),
  webside: componentTexts(websideStepSource, 'StepPersonalInfo.vue'),
}

const t = (key: string, params: Record<string, unknown> = {}): string => useNuxtApp().$i18n.t(key, params)

function hasField(wrapper: VueWrapper, name: string): boolean {
  return wrapper.find(`[name="${name}"]`).exists()
}

describe.each(trees(StepPersonalInfo, WebsideStepPersonalInfo))('$tree Checkout/StepPersonalInfo', ({ tree, C, own }) => {
  beforeEach(() => {
    session.loggedIn.value = false
  })

  const mount = (overrides: Record<string, unknown> = {}, stubs: Record<string, boolean> = {}) =>
    mountSuspended(C, { route: false, props: makeProps(overrides), global: { stubs } })

  it('omits the sole shipping country but sends it with the order', async () => {
    clearNuxtData()
    let checkout!: Awaited<ReturnType<typeof useCheckoutForm>>
    const Page = defineComponent({
      async setup() {
        checkout = await useCheckoutForm()
        return () => h(C, makeProps({ formState: checkout.formState, countryOptions: checkout.countryOptions.value }))
      },
    })
    const wrapper = await mountSuspended(Page, { route: false })
    const { formState, countryOptions, selectedCountry } = checkout

    expect(countryOptions.value.map(option => option.value)).toEqual([CYPRUS.alpha2])
    expect(hasField(wrapper, 'country')).toBe(false)
    expect(wrapper.findAll('label').map(label => label.text())).not.toContain(t('form.country'))
    expect(formState.country).toBe(CYPRUS.alpha2)
    expect(buildOrderCreateBody(formState, {
      selectedCountry: selectedCountry.value,
      loyaltyDiscount: null,
      giftCards: [],
      meta: null,
      ga4: null,
      googleAds: null,
      attribution: null,
    }).countryId).toBe(CYPRUS.alpha2)
  })

  // #767: nothing of the address is asked before the delivery is chosen.
  it('asks for the country when two are offered and no address', async () => {
    const wrapper = await mount()

    expect(wrapper.find('select[autocomplete="country"]').exists()).toBe(true)
    for (const name of ['street', 'streetNumber', 'zipcode', 'city', 'region', 'addressTitle', 'billingVatId']) {
      expect(hasField(wrapper, name), name).toBe(false)
    }
  })

  describe('Django\'s field errors from a rejected order', () => {
    const errors = [
      { name: 'email', message: 'Εισήγαγε έγκυρη διεύθυνση email' },
      { name: 'firstName', message: 'Το όνομα είναι υποχρεωτικό' },
    ]

    it('renders them under their inputs when the step mounts with them', async () => {
      const wrapper = await mount({ serverErrors: errors })
      await nextTick()

      expect(wrapper.text()).toContain(errors[0]!.message)
      expect(wrapper.text()).toContain(errors[1]!.message)
    })

    it('renders errors that arrive after the step mounted', async () => {
      const wrapper = await mount()
      expect(wrapper.text()).not.toContain(errors[0]!.message)

      await wrapper.setProps({ serverErrors: errors })
      await nextTick()

      expect(wrapper.text()).toContain(errors[0]!.message)
    })
  })

  describe('phone: a country picker joined to the number', () => {
    /** The dial code UInput renders in its leading slot, in front of the digits. */
    const dialCode = (wrapper: VueWrapper) =>
      wrapper.find('input[type="tel"]').element.parentElement!.querySelector('[data-slot="leading"]')?.textContent?.trim()

    it('follows the delivery country: its flag on the picker, its code in front of the digits', async () => {
      const wrapper = await mount({
        formState: makeFormState({ country: 'CY', phoneCountry: '' }),
        countryOptions: [{ label: 'Ελλάδα', value: 'GR' }, { label: 'Κύπρος', value: 'CY' }],
      })

      await vi.waitFor(() => expect(dialCode(wrapper)).toBe('+357'))
      const picker = wrapper.findComponent({ name: 'USelectMenu' })
      expect(picker.find('button').attributes('aria-label')).toBe('Κωδικός χώρας τηλεφώνου: Κύπρος (+357)')
      const phone = wrapper.find('input[type="tel"]')
      expect(phone.attributes('autocomplete')).toBe('tel')
      expect(phone.attributes('placeholder')).toBe('96123456')
      // The contract is "padding sized to the code, never an overlay on
      // the digits" — the padding utility is how it is sized.
      expect(phone.classes()).toContain('ps-(--dial-code-length)')
    })

    it('a Greek number can stay +30 while delivering to Cyprus', async () => {
      const wrapper = await mount({
        formState: makeFormState({ country: 'CY', phoneCountry: 'GR' }),
        countryOptions: [{ label: 'Κύπρος', value: 'CY' }],
      })

      await vi.waitFor(() => expect(dialCode(wrapper)).toBe('+30'))
      expect(wrapper.find('input[type="tel"]').attributes('placeholder')).toBe('6912345678')
    })

    it('has no recognised-country badge or hint', async () => {
      const wrapper = await mount({ formState: makeFormState({ country: 'CY', phone: '+35796123456' }) })

      await vi.waitFor(() => expect(dialCode(wrapper)).toBe('+357'))
      expect(wrapper.text()).not.toContain('Αναγνωρίστηκε')
      expect(wrapper.text()).not.toContain('ξεκινήστε')
    })
  })

  describe('the cards (default tree)', () => {
    it.runIf(tree === 'default')('puts contact and recipient in their own titled sections, with the notes last', async () => {
      const wrapper = await mount()

      expect(wrapper.findAll('h2').map(heading => heading.text())).toEqual(['Στοιχεία επικοινωνίας', 'Παραλήπτης'])
      const names = wrapper.findAll('[name]').map(el => el.attributes('name'))
      expect(names.indexOf('email')).toBeLessThan(names.indexOf('firstName'))
      expect(names.indexOf('firstName')).toBeLessThan(names.indexOf('country'))
      expect(names.at(-1)).toBe('customerNotes')
    })

    it.runIf(tree === 'default')('says what the phone number is for', async () => {
      const wrapper = await mount()

      expect(wrapper.text()).toContain('Για ενημερώσεις παράδοσης με SMS.')
    })

    it.runIf(tree === 'default')('drops the contact card while a saved address is picked', async () => {
      const wrapper = await mount({ savedAddresses: [makeAddress(1)], selectedSavedAddressId: 1, mode: 'saved' })

      expect(hasField(wrapper, 'email')).toBe(false)
      expect(wrapper.text()).not.toContain('Στοιχεία επικοινωνίας')
    })
  })

  describe('saved addresses', () => {
    const saved = { savedAddresses: [makeAddress(1), makeAddress(2)], selectedSavedAddressId: 1 }

    it('lists the shopper\'s addresses above the form and reports a pick', async () => {
      const wrapper = await mount({ ...saved, mode: 'new' })

      await wrapper.find('[role="radio"][value="2"]').trigger('click')

      expect(wrapper.emitted('select-saved-address')).toEqual([[2]])
    })

    it.runIf(tree === 'webside')('reports the "new address" card', async () => {
      const wrapper = await mount({ ...saved, mode: 'saved' })

      await wrapper.find('[role="radio"][value="__new__"]').trigger('click')

      expect(wrapper.emitted('use-new-address')).toHaveLength(1)
    })

    it.runIf(tree === 'default')('reports the "new address" button', async () => {
      const wrapper = await mount({ ...saved, mode: 'saved' })

      await wrapper.findAll('button').find(button => button.text() === 'Νέα διεύθυνση')!.trigger('click')

      expect(wrapper.emitted('use-new-address')).toHaveLength(1)
    })

    it('hides the recipient inputs while a saved address is picked', async () => {
      const wrapper = await mount({ ...saved, mode: 'saved' })

      expect(hasField(wrapper, 'firstName')).toBe(false)
      expect(hasField(wrapper, 'country')).toBe(false)
      // Order notes are about the order, not the address.
      expect(hasField(wrapper, 'customerNotes')).toBe(true)
    })

    it('shows no address picker to a shopper without saved addresses', async () => {
      const wrapper = await mount()

      expect(wrapper.findComponent({ name: own('CheckoutSavedAddresses') }).exists()).toBe(false)
      expect(hasField(wrapper, 'firstName')).toBe(true)
    })
  })

  // The demo accounts' saved addresses had no region and no phone
  // (2026-10-16). The saved mode renders neither field, so «Continue»
  // failed on errors with nowhere to show and did nothing on screen. The
  // region is the delivery step's now; the phone and the name are here.
  describe('a saved address that fails checkout\'s rules', () => {
    // Stands in for `step1Schema`: the step only needs a schema that
    // rejects the two fields.
    const NAME_MISSING = 'Συμπλήρωσε το επώνυμο'
    const PHONE_MISSING = 'Συμπλήρωσε το τηλέφωνο'
    const schema = z.object({
      lastName: z.string().min(1, { error: NAME_MISSING }),
      phone: z.string().min(1, { error: PHONE_MISSING }),
    })
    const incomplete = { ...makeAddress(1), lastName: '', phone: '' }

    /**
     * The step inside the checkout page's half of the contract:
     * `edit-address` opens the fields, as `editSelectedAddress` does.
     * Attached, so the scroll can find the field by its id.
     */
    async function mountOpening(overrides: { mode?: 'saved' | 'new', serverErrors?: unknown[] } = {}) {
      const props = makeProps({
        formState: makeFormState({ firstName: 'Μαρία', country: 'GR' }),
        schema,
        savedAddresses: [incomplete],
        selectedSavedAddressId: 1,
        serverErrors: overrides.serverErrors,
      })
      const Page = defineComponent({
        setup() {
          const mode = ref(overrides.mode ?? 'saved')
          const openFields = () => {
            mode.value = 'new'
          }
          return () => h(C, { ...props, mode: mode.value, onEditAddress: openFields })
        },
      })
      const page = await mountSuspended(Page, { route: false, attachTo: document.body })
      return { page, step: page.findComponent(C) }
    }

    /** The control a field's label points at. */
    function controlOf(wrapper: VueWrapper, label: string) {
      const labelEl = wrapper.findAll('label').find(l => l.text().startsWith(label))
      if (!labelEl) throw new Error(`no field "${label}"`)
      return labelEl.attributes('for')
    }

    it('pressing «Continue» opens the address with each error under its field, and goes to the first', async () => {
      const scrolled: string[] = []
      vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
        scrolled.push(this.id)
      })
      const { page, step } = await mountOpening()

      await submitForm(page)

      await vi.waitFor(() => expect(scrolled).toEqual([controlOf(page, t('form.last_name'))]))
      expect(step.emitted('edit-address')).toHaveLength(1)
      expect(step.emitted('next')).toBeUndefined()
      expect(page.text()).toContain(NAME_MISSING)
      expect(page.text()).toContain(PHONE_MISSING)
    })

    it('opens the address for Django\'s error on a field the card stands for', async () => {
      const message = 'Εισήγαγε έγκυρο αριθμό τηλεφώνου'
      const { page, step } = await mountOpening({ serverErrors: [{ name: 'phone', message }] })

      await vi.waitFor(() => expect(page.text()).toContain(message))
      expect(step.emitted('edit-address')).toHaveLength(1)
    })

    // The webside copy opens the fields but does not mark them ahead of «Continue».
    it.runIf(tree === 'default')('marks what is wrong as soon as the checkout opens a picked address', async () => {
      const { page, step } = await mountOpening({ mode: 'new' })

      await vi.waitFor(() => expect(page.text()).toContain(NAME_MISSING))
      expect(page.text()).toContain(PHONE_MISSING)
      expect(step.emitted('next')).toBeUndefined()
    })
  })

  describe('the refusal of marketing email', () => {
    const REFUSAL = componentTexts(refusalSource, 'MarketingOptOut.vue').t('refuse')
    const refusalBoxes = (wrapper: VueWrapper) => wrapper.findAll('label').filter(label => label.text().includes(REFUSAL))
    const refusalBox = (wrapper: VueWrapper) => checkboxLabelled(wrapper, REFUSAL)!

    it.each([
      ['a guest', false, {}],
      ['a signed-in buyer who types', true, {}],
      ['a signed-in buyer with a saved address picked', true, { savedAddresses: [makeAddress(1)], selectedSavedAddressId: 1, mode: 'saved' }],
    ])('is shown once, unticked, to %s', async (_who, loggedIn, overrides) => {
      session.loggedIn.value = loggedIn

      const wrapper = await mount(overrides)

      expect(refusalBoxes(wrapper)).toHaveLength(1)
      expect(refusalBox(wrapper).attributes('aria-checked')).toBe('false')
    })

    it('goes to the order\'s form, stays when the shopper comes back to the step, and can be taken back', async () => {
      const formState = makeFormState()
      const first = await mount({ formState })
      await refusalBox(first).trigger('click')
      expect(formState.marketingOptOut).toBe(true)
      first.unmount()

      const second = await mount({ formState })
      expect(refusalBox(second).attributes('aria-checked')).toBe('true')

      await refusalBox(second).trigger('click')
      expect(formState.marketingOptOut).toBe(false)
    })

    it('is not the reminder\'s box: ticking it asks for no reminder', async () => {
      setTenantPreferences({ checkoutReminders: true })
      reminder.requests.length = 0
      useCheckoutReminderStore().reset()
      const wrapper = await mount({ formState: makeFormState({ email: 'maria@example.com' }) })

      await refusalBox(wrapper).trigger('click')
      await flushPromises()

      expect(checkboxLabelled(wrapper, checkoutReminderConsentText('el'))!.attributes('aria-checked')).toBe('false')
      expect(reminder.requests).toEqual([])
    })
  })

  describe('the cart reminder box', () => {
    const box = (wrapper: VueWrapper) => checkboxLabelled(wrapper, checkoutReminderConsentText('el'))!

    /** A guest at a checkout with a cart, on a store that sends reminders. */
    async function mountGuest(email = '', cart = makeCart()) {
      setTenantPreferences({ checkoutReminders: true })
      reminder.requests.length = 0
      // No cart while the store is reset: nothing is left chosen for this one.
      useCartStore().cart = null
      useCheckoutReminderStore().reset()
      useCartStore().cart = cart
      const formState = makeFormState({ email })
      const wrapper = await mount({ formState })
      return { wrapper, formState }
    }

    it('is unticked, optional, and reads the sentence Django keeps', async () => {
      const { wrapper } = await mountGuest()

      expect(box(wrapper).attributes('aria-checked')).toBe('false')
      const label = wrapper.get(`label[for="${box(wrapper).attributes('id')}"]`)
      expect(label.text().replace(/\s+/g, ' ')).toContain(checkoutReminderConsentText('el'))
      expect(reminder.requests).toEqual([])
    })

    it('asks only for a committed address, never on a keystroke, and takes it back on untick', async () => {
      const { wrapper } = await mountGuest()
      await box(wrapper).trigger('click')
      const email = wrapper.get<HTMLInputElement>('input[type="email"]')

      // Typing: `input` events alone.
      for (const value of ['maria@example.co', 'maria@example.com']) {
        email.element.value = value
        await email.trigger('input')
      }
      await flushPromises()
      expect(reminder.requests).toEqual([])

      await email.trigger('change')
      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com']))

      await box(wrapper).trigger('click')
      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com', 'DELETE']))
      expect(box(wrapper).attributes('aria-checked')).toBe('false')
    })

    it('asks at once when the box is ticked with an address already typed', async () => {
      const { wrapper } = await mountGuest('maria@example.com')

      await box(wrapper).trigger('click')

      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com']))
    })

    /** The box ticked for maria@example.com, and the email field. */
    async function mountTicked() {
      const { wrapper } = await mountGuest('maria@example.com')
      await box(wrapper).trigger('click')
      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com']))
      const email = wrapper.get<HTMLInputElement>('input[type="email"]')
      const setEmail = async (value: string) => {
        email.element.value = value
        await email.trigger('input')
        await email.trigger('change')
        await flushPromises()
      }
      return { wrapper, email, setEmail }
    }

    const line = (wrapper: VueWrapper) => box(wrapper).element.closest('div:has(> [role="status"])')!.querySelector('[role="status"]')!
    const NEW_TICK = tree === 'webside'
      ? 'Για υπενθύμιση στη νέα διεύθυνση, τσεκάρετε ξανά το κουτί.'
      : 'Για υπενθύμιση στη νέα διεύθυνση, τσέκαρε ξανά το κουτί.'

    it('unticks when the address changes and announces that the new one needs a tick, until it gets one', async () => {
      const { wrapper, setEmail } = await mountTicked()
      // In the page before its text, or a screen reader says nothing.
      const status = line(wrapper)
      expect(status.textContent!.trim()).toBe('')

      await setEmail('nikos@example.com')
      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com', 'DELETE']))
      expect(box(wrapper).attributes('aria-checked')).toBe('false')
      expect(line(wrapper)).toBe(status)
      expect(status.textContent!.trim()).toBe(NEW_TICK)

      await box(wrapper).trigger('click')
      await vi.waitFor(() => expect(reminder.requests).toEqual(['POST maria@example.com', 'DELETE', 'POST nikos@example.com']))
      expect(status.textContent!.trim()).toBe('')
      expect(box(wrapper).attributes('aria-checked')).toBe('true')
    })

    it('stops asking for a new tick once the field is as it was', async () => {
      const { wrapper, setEmail } = await mountTicked()
      await setEmail('nikos@example.com')
      expect(line(wrapper).textContent!.trim()).toBe(NEW_TICK)

      await setEmail('maria@example.com')

      expect(line(wrapper).textContent!.trim()).toBe('')
      expect(box(wrapper).attributes('aria-checked')).toBe('false')
      expect(reminder.requests).toEqual(['POST maria@example.com', 'DELETE'])
    })

    // The press leaves the field first: its change unticks the box, and the
    // click would tick it for the new address.
    it('takes a press on the ticked box as an untick, though the address changed on the way', async () => {
      const { wrapper, email } = await mountTicked()
      // Typed, the field not left yet: `setValue` would send `change` too.
      email.element.value = 'nikos@example.com'
      await email.trigger('input')

      await box(wrapper).trigger('pointerdown')
      await email.trigger('change')
      await box(wrapper).trigger('click')
      await flushPromises()

      expect(box(wrapper).attributes('aria-checked')).toBe('false')
      await vi.waitFor(() => expect(reminder.requests.at(-1)).toBe('DELETE'))
      expect(reminder.requests.filter(request => request.startsWith('POST'))).toEqual(['POST maria@example.com'])
    })

    it('ticks by the keyboard after a press that never became a click', async () => {
      const { wrapper, setEmail } = await mountTicked()
      await box(wrapper).trigger('pointerdown')
      await setEmail('nikos@example.com')

      await box(wrapper).trigger('keydown', { key: ' ' })
      await box(wrapper).trigger('click')

      await vi.waitFor(() => expect(reminder.requests.at(-1)).toBe('POST nikos@example.com'))
      expect(box(wrapper).attributes('aria-checked')).toBe('true')
    })

    it('is ticked again after a reload while the cart says it was ticked, and an untick withdraws it', async () => {
      const { wrapper } = await mountGuest('', makeCart({ checkoutReminderRequested: true }))

      expect(box(wrapper).attributes('aria-checked')).toBe('true')
      await box(wrapper).trigger('click')

      await vi.waitFor(() => expect(reminder.requests).toEqual(['DELETE']))
      expect(box(wrapper).attributes('aria-checked')).toBe('false')
    })

    it.each([
      ['a signed-in shopper', true, true],
      ['a store that sends no reminders', false, false],
    ])('is not there for %s', async (_who, loggedIn, checkoutReminders) => {
      setTenantPreferences({ checkoutReminders })
      session.loggedIn.value = loggedIn

      const wrapper = await mount()

      expect(box(wrapper)).toBeUndefined()
    })
  })

  it('moves on once its form is submitted', async () => {
    const wrapper = await mount()

    await submitForm(wrapper)

    expect(wrapper.emitted('next')).toHaveLength(1)
  })

  /**
   * The page is live HTML until its scripts have run: a shopper types into
   * it, and an in-app browser fills it, before Vue takes it over.
   */
  describe('filled in before the page hydrated', () => {
    /** An app that hydrates inside this Nuxt app: its plugins, its composables. */
    function appOf(props: Record<string, unknown>, beside: () => VNode[] = () => []) {
      const nuxtApp = useNuxtApp()
      const app = createSSRApp({ render: () => h(Suspense, null, () => h('div', [h(C, props), ...beside()])) })
      const { provides, components, directives, config } = nuxtApp.vueApp._context
      Object.assign(app._context.provides, provides)
      Object.assign(app._context.components, components)
      Object.assign(app._context.directives, directives)
      Object.assign(app.config.globalProperties, config.globalProperties)
      // vue-i18n finds its instance through a symbol it leaves on the app.
      return Object.assign(app, { $nuxt: nuxtApp, __VUE_I18N_SYMBOL__: Reflect.get(nuxtApp.vueApp, '__VUE_I18N_SYMBOL__') })
    }

    // The browser fired that email's `change` before anything listened. The
    // shopper can go on while a part of the page still loads: the step then
    // leaves without ever having mounted.
    it.each([
      ['once the page is there', false],
      ['while a part of the page still loads', true],
    ])('takes back a reminder consent given before a reload, for whatever address it was, %s', async (_when, loading) => {
      let waits: Promise<void> = Promise.resolve()
      const Pending = defineComponent({
        async setup() {
          await waits
          return () => h('p')
        },
      })
      const beside = () => [h(Pending)]
      setTenantPreferences({ checkoutReminders: true })
      reminder.requests.length = 0
      useCartStore().cart = null
      useCheckoutReminderStore().reset()
      useCartStore().cart = makeCart({ checkoutReminderRequested: true })
      const container = document.createElement('div')
      container.innerHTML = await renderToString(appOf(makeProps(), beside))
      document.body.append(container)
      if (loading) waits = new Promise(() => {})
      const ticked = () => [...container.querySelectorAll('[role="checkbox"]')].map(control => control.getAttribute('aria-checked'))
      expect(ticked()).toEqual(['false', 'true'])
      container.querySelector<HTMLInputElement>('input[type="email"]')!.value = 'maria@example.gr'

      const app = appOf(makeProps(), beside)
      app.mount(container)

      await vi.waitFor(() => expect(reminder.requests).toEqual(['DELETE']))
      await nextTick()
      expect(ticked()).toEqual(['false', 'false'])
      expect(container.textContent).toContain(OWN[tree].t('reminder_new_tick'))
      app.unmount()
      container.remove()
    })

    it('keeps every field as it was filled, on the page and in the order', async () => {
      // Vue's development build reports the typed note, and only that, as a
      // mismatch: once as a warning, once as the error it always adds.
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const container = document.createElement('div')
      const asServed = () => makeFormState({ country: 'GR', customerNotes: '' })
      container.innerHTML = await renderToString(appOf(makeProps({ formState: asServed() })))
      document.body.append(container)
      const field = (name: string) => container.querySelector<HTMLInputElement | HTMLTextAreaElement>(`input[name="${name}"], textarea[name="${name}"]`)!
      // The label is right before any script runs, for a filler that reads it.
      expect(container.querySelectorAll(`label[for="${field('phone').id}"]`)).toHaveLength(1)
      const filled = { firstName: 'Μαρία', lastName: 'Παπαδοπούλου', email: 'maria@example.gr', phone: '6912345678', customerNotes: 'Στον θυρωρό' }
      for (const [name, value] of Object.entries(filled)) field(name).value = value

      const formState = asServed()
      const app = appOf(makeProps({ formState }))
      app.mount(container)
      await vi.waitFor(() => expect(formState.phone).toBe('+306912345678'))

      expect(formState).toMatchObject({ ...filled, phone: '+306912345678' })
      expect(Object.fromEntries(Object.keys(filled).map(name => [name, field(name).value]))).toEqual(filled)
      expect(warned.mock.calls.filter(([message]) => String(message).includes('mismatch')).map(([, node]) => node)).toEqual([field('customerNotes')])
      app.unmount()
      container.remove()
    })
  })
})
