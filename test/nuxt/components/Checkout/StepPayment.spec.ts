import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import * as z from 'zod'
import StepPayment from '~/components/Checkout/StepPayment.vue'
import WebsideStepPayment from '~/components/variants/webside/Checkout/StepPayment.vue'
import { makeCheckoutForm } from '~~/test/fixtures/checkoutForm'
import { makePayWay } from '~~/test/fixtures/payWay'
import { submitForm } from '~~/test/helpers/form'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { newsletterConsent } from '~~/shared/i18n/newsletterConsent'

/**
 * The payment step. Two operator-authored HTML fields reach it from
 * Django admin: a short `description` under each method, and
 * `instructions` for the chosen one. The instructions used to render
 * expanded — 500-700 characters with a numbered list — which pushed the
 * order summary and the place-order CTA below the fold on a phone. They
 * sit behind a disclosure now: collapsed by default, open on demand, and
 * collapsed again when the method changes so one method's steps never
 * show under another's name.
 *
 * The default tree was redesigned (radio cards, a Review card); the
 * webside copy keeps the original body below, run on its own, and
 * the redesign has its own suite after it. The terms notice sits inside
 * the default step's Review card, and on webside in the page's sidebar
 * above the order button.
 */

const CARD_INSTRUCTIONS
  = '<p>Η πληρωμή ολοκληρώνεται online με <strong>κάρτα</strong>.</p>'
    + '<ol><li>Μεταφέρεσαι σε ασφαλές τραπεζικό περιβάλλον.</li></ol>'

const COD_INSTRUCTIONS = '<p>Πληρώνεις σε <strong>μετρητά</strong> στον διανομέα.</p>'

function makePayWayOptions() {
  return [
    {
      label: 'Πληρωμή με Κάρτα',
      value: 6,
      description: 'Πληρωμή online με χρεωστική ή πιστωτική κάρτα.',
      instructions: CARD_INSTRUCTIONS,
      freeThresholdHint: '',
      embeddedVideos: [],
    },
    {
      label: 'Αντικαταβολή (+2,99 €)',
      value: 5,
      description: '<div>Πληρωμή σε μετρητά κατά την παράδοση</div>',
      instructions: COD_INSTRUCTIONS,
      freeThresholdHint: 'Δωρεάν για παραγγελίες άνω των 50,00 €',
      embeddedVideos: [],
    },
    {
      label: 'Χωρίς οδηγίες',
      value: 7,
      description: '',
      instructions: '',
      freeThresholdHint: '',
      embeddedVideos: [],
    },
  ]
}

function makeProps(overrides: Record<string, unknown> = {}) {
  return {
    formState: reactive(makeCheckoutForm({ payWay: 6 })),
    schema: null,
    payWayOptions: makePayWayOptions(),
    ...overrides,
  }
}

function buttonByText(wrapper: VueWrapper, text: string) {
  return wrapper.findAll('button').find(button => button.text().includes(text))
}

describe.each(trees(StepPayment, WebsideStepPayment))('$tree Checkout/StepPayment videos in a pay way\'s texts', ({ C }) => {
  const frame = (id: string) => `<p><iframe src="https://www.youtube.com/embed/${id}"></iframe></p>`
  const mount = () => mountSuspended(C, {
    route: false,
    props: {
      formState: reactive(makeCheckoutForm({ payWay: 6 })),
      schema: null,
      payWayOptions: [{
        ...makePayWayOptions()[0]!,
        description: frame('AAAAAAAAAAA'),
        instructions: frame('BBBBBBBBBBB'),
        embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }, { videoId: 'BBBBBBBBBBB', madeForKids: true }],
      }],
      isSubmitting: false,
      newsletterConsent: null,
      newsletterWanted: false,
    },
  })

  it('plays the one the pay way says is not Made For Kids, and links the other', async () => {
    const wrapper = await mount()

    expect(wrapper.findAll('button.embed-facade')).toHaveLength(1)
    // A video alone is instructions enough to offer.
    const trigger = buttonByText(wrapper, 'Οδηγίες πληρωμής')
    expect(trigger).toBeDefined()
    await trigger!.trigger('click')
    expect(wrapper.findAll('a.embed-facade').map(link => link.attributes('href')))
      .toEqual(['https://www.youtube.com/watch?v=BBBBBBBBBBB'])
  })
})

describe.each(trees(StepPayment, WebsideStepPayment))('$tree Checkout/StepPayment text from the editor', ({ C }) => {
  // The class is the contract: `.pay-way-text` gives the editor's lists their
  // markers and its paragraphs their spacing, which Tailwind's preflight takes away.
  it('styles the description and the instructions alike', async () => {
    const wrapper = await mountSuspended(C, {
      route: false,
      props: makeProps({ payWayOptions: [{ ...makePayWayOptions()[0]!, description: '<ol><li>Περιγραφή</li></ol>', instructions: '<ol><li>Οδηγία</li></ol>' }] }),
    })

    await buttonByText(wrapper, 'Οδηγίες πληρωμής')!.trigger('click')

    expect(wrapper.findAll('.pay-way-text li').map(item => item.text())).toEqual(['Περιγραφή', 'Οδηγία'])
  })
})

describe('Webside Checkout/StepPayment', () => {
  const C = WebsideStepPayment
  const mount = (overrides: Record<string, unknown> = {}) =>
    mountSuspended(C, { route: false, props: makeProps(overrides) })

  /** The disclosure's trigger, or undefined when there is nothing to disclose. */
  const trigger = (wrapper: VueWrapper) => buttonByText(wrapper, 'Οδηγίες πληρωμής')

  describe('payment method descriptions', () => {
    it('renders each method description as HTML, not escaped text', async () => {
      const wrapper = await mount()

      // TinyMCE stores a <div> wrapper; escaping it would print the tag.
      expect(wrapper.text()).toContain('Πληρωμή σε μετρητά κατά την παράδοση')
      expect(wrapper.html()).not.toContain('&lt;div&gt;')
    })

    it('renders the free-threshold hint beside the surcharge', async () => {
      const wrapper = await mount()

      expect(wrapper.text()).toContain('Δωρεάν για παραγγελίες άνω των 50,00 €')
    })

    it('strips scripts and event handlers from the operator HTML', async () => {
      const options = makePayWayOptions()
      options[0]!.description = '<p>Ασφαλής πληρωμή</p><script>window.pwned = 1</script><img src="x" onerror="window.pwned = 1">'
      options[0]!.instructions = '<p>Βήματα</p><script>window.pwned = 2</script><a href="javascript:alert(1)" onclick="alert(1)">link</a>'
      const wrapper = await mount({ payWayOptions: options })
      await trigger(wrapper)!.trigger('click')
      await flushPromises()

      const html = wrapper.html()
      expect(wrapper.text()).toContain('Ασφαλής πληρωμή')
      expect(wrapper.text()).toContain('Βήματα')
      expect(html).not.toContain('<script')
      expect(html).not.toContain('onerror')
      expect(html).not.toContain('onclick')
      expect(html).not.toContain('javascript:')
    })
  })

  describe('instructions disclosure', () => {
    it('is collapsed by default, so the CTA stays above the fold', async () => {
      const wrapper = await mount()

      expect(trigger(wrapper)).toBeDefined()
      // UCollapsible unmounts its content while closed.
      expect(wrapper.text()).not.toContain('ασφαλές τραπεζικό περιβάλλον')
    })

    it('reveals the selected method\'s instructions when opened', async () => {
      const wrapper = await mount()

      await trigger(wrapper)!.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('ασφαλές τραπεζικό περιβάλλον')
      expect(wrapper.text()).not.toContain('στον διανομέα')
    })

    it('collapses again when the shopper picks another method', async () => {
      const formState = reactive(makeCheckoutForm({ payWay: 6 }))
      const wrapper = await mount({ formState })
      await trigger(wrapper)!.trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('ασφαλές τραπεζικό περιβάλλον')

      await wrapper.find('[role="radio"][value="5"]').trigger('click')
      await flushPromises()

      expect(formState.payWay).toBe(5)
      // Left open it would show the card steps under the COD heading.
      expect(wrapper.text()).not.toContain('ασφαλές τραπεζικό περιβάλλον')
      expect(wrapper.text()).not.toContain('στον διανομέα')
    })

    it('renders no trigger for a method without instructions', async () => {
      const wrapper = await mount({ formState: reactive({ payWay: 7 }) })

      expect(trigger(wrapper)).toBeUndefined()
    })

    it('renders no trigger for instructions an editor emptied', async () => {
      const options = makePayWayOptions()
      options[2]!.instructions = '<p>&nbsp;</p>'
      const wrapper = await mount({ formState: reactive({ payWay: 7 }), payWayOptions: options })

      expect(trigger(wrapper)).toBeUndefined()
    })
  })

  it('emits back from the back button', async () => {
    const wrapper = await mount()

    await buttonByText(wrapper, 'Πίσω')!.trigger('click')

    expect(wrapper.emitted('back')).toHaveLength(1)
  })

  describe('submitting the step', () => {
    const mountValidated = (form: Partial<CheckoutFormState>) =>
      mount({ formState: reactive(makeCheckoutForm(form)), schema: z.object({ payWay: z.number().min(1) }) })

    // The terms notice sits above the sidebar's order button, not here.
    it('draws no terms notice or checkbox of its own', async () => {
      const wrapper = await mount()

      expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)
      expect(wrapper.find('a[href="/terms-of-use"]').exists()).toBe(false)
    })

    it('emits submit for a valid pay way', async () => {
      const wrapper = await mountValidated({ payWay: 6 })

      await submitForm(wrapper)

      expect(wrapper.emitted('submit')).toHaveLength(1)
    })

    it('refuses without a pay way', async () => {
      const wrapper = await mountValidated({ payWay: undefined })

      await submitForm(wrapper)

      expect(wrapper.emitted('submit')).toBeUndefined()
    })
  })
})

/**
 * The redesigned step: one radio card per pay way, the Review card and
 * the terms notice. The page owns Back and Pay, which submits the step's
 * form: it validates the pay way and guards against double submission.
 */
const payWayOption = (overrides: Record<string, unknown> & { value: number }, payWay: Parameters<typeof makePayWay>[0] = {}) => {
  const fixture = makePayWay({ id: overrides.value, ...payWay })
  return {
    label: 'x',
    providerCode: fixture.providerCode,
    settlement: fixture.settlement,
    cost: 0,
    description: '',
    instructions: '',
    freeThresholdHint: '',
    embeddedVideos: fixture.embeddedVideos,
    ...overrides,
  }
}

const VIVA = payWayOption({ label: 'Κάρτα (Viva)', name: 'Κάρτα, Apple Pay ή Google Pay', value: 6, description: 'Επεξεργασία από τη Viva Wallet', instructions: CARD_INSTRUCTIONS }, { providerCode: 'viva_wallet', settlement: 'online' })
const STRIPE = payWayOption({ label: 'Κάρτα Stripe', name: 'Κάρτα μέσω Stripe', value: 8, description: 'Πληρωμή χωρίς έξοδο από τη σελίδα' }, { providerCode: 'stripe', settlement: 'online' })
const COD = payWayOption({
  label: 'Αντικαταβολή (+2,00 €)',
  name: 'Αντικαταβολή',
  value: 5,
  cost: 2,
  description: '<div>Πληρωμή σε μετρητά κατά την παράδοση</div>',
  instructions: COD_INSTRUCTIONS,
  freeThresholdHint: 'Δωρεάν για παραγγελίες άνω των 50,00 €',
}, { providerCode: 'cash_on_delivery', settlement: 'courier_cash' })
const TRANSFER = payWayOption({ label: 'Έμβασμα', name: 'Τραπεζικό έμβασμα', value: 7 }, { providerCode: 'bank_transfer', settlement: 'offline_transfer' })

const FORM: Partial<CheckoutFormState> = {
  payWay: 6,
  email: 'demo@grooveshop.space',
  phone: '+306900000000',
  firstName: 'Δήμος',
  lastName: 'Δοκιμής',
  shippingMethod: 'home_delivery',
  street: 'Τσιμισκή',
  streetNumber: '45',
  zipcode: '54622',
  city: 'Θεσσαλονίκη',
  documentType: 'RECEIPT',
}

describe('Checkout/StepPayment (redesign)', () => {
  const mountStep = async (overrides: Record<string, unknown> = {}, form: Partial<CheckoutFormState> = {}) => {
    const formState = reactive(makeCheckoutForm({ ...FORM, ...form }))
    const wrapper = await mountSuspended(StepPayment, {
      route: false,
      props: { formState, schema: z.object({ payWay: z.number().min(1) }), payWayOptions: [VIVA, STRIPE, COD, TRANSFER], isSubmitting: false, newsletterConsent: null, newsletterWanted: false, ...overrides },
    })
    return { wrapper, formState }
  }

  const radios = (wrapper: VueWrapper) => wrapper.findAll('[role="radio"]')
  const card = (wrapper: VueWrapper, value: number) => wrapper.get(`[role="radio"][value="${value}"]`).element.closest('[data-slot="item"]') as HTMLElement
  const eur = (value: number) => useNuxtApp().$i18n.n(value, 'currency')

  describe('payment method cards', () => {
    it('offers one radio per pay way, named without the surcharge suffix', async () => {
      const { wrapper } = await mountStep()

      expect(radios(wrapper)).toHaveLength(4)
      expect(wrapper.text()).toContain('Αντικαταβολή')
      expect(wrapper.text()).not.toContain('(+2,00 €)')
    })

    // The card's heading names the group on screen; a visible legend said
    // "payment method" a second time right under it. The class is the
    // contract: the legend must stay in the accessibility tree.
    it('names the group for assistive tech without repeating the heading on screen', async () => {
      const { wrapper } = await mountStep()

      const legend = wrapper.get('legend')
      expect(legend.text()).toBe(wrapper.get('h2').text())
      expect(legend.classes()).toContain('sr-only')
    })

    // parler allows a blank name per locale: the card then reads its
    // label rather than an empty title.
    it('titles a pay way with no name in this language by its label', async () => {
      const nameless = payWayOption({ label: 'Τραπεζική κατάθεση', name: '', value: 9 }, { providerCode: 'bank_transfer', settlement: 'offline_transfer' })
      const { wrapper } = await mountStep({ payWayOptions: [nameless] })

      expect(wrapper.get('[data-slot="item"]').text()).toContain('Τραπεζική κατάθεση')
    })

    it('picking a card sets the pay way', async () => {
      const { wrapper, formState } = await mountStep()

      await wrapper.get('[role="radio"][value="5"]').trigger('click')
      await flushPromises()

      expect(formState.payWay).toBe(5)
    })

    it('shows the real surcharge on the pay way that charges one', async () => {
      const { wrapper } = await mountStep()

      expect(card(wrapper, 5).textContent).toContain(`+${eur(2)}`)
      expect(card(wrapper, 7).textContent).not.toContain('+')
    })

    // A card provider can carry a quoted fee too: it shows beside its brands.
    it('shows the surcharge of a card method beside its brands', async () => {
      const { wrapper } = await mountStep({ payWayOptions: [{ ...STRIPE, cost: 1.5 }, COD] })

      expect(card(wrapper, 8).textContent).toContain('VISA')
      expect(card(wrapper, 8).textContent).toContain(`+${eur(1.5)}`)
    })

    it('shows card brands on the card methods only', async () => {
      const { wrapper } = await mountStep()

      expect(card(wrapper, 6).textContent).toContain('VISA')
      expect(card(wrapper, 8).textContent).toContain('MC')
      expect(card(wrapper, 5).textContent).not.toContain('VISA')
      expect(card(wrapper, 7).textContent).not.toContain('VISA')
    })

    it('renders the operator description as HTML, not escaped text', async () => {
      const { wrapper } = await mountStep()

      expect(wrapper.text()).toContain('Πληρωμή σε μετρητά κατά την παράδοση')
      expect(wrapper.html()).not.toContain('&lt;div&gt;')
    })

    it('says when the surcharge is waived above a threshold', async () => {
      const { wrapper } = await mountStep()

      expect(card(wrapper, 5).textContent).toContain('Δωρεάν για παραγγελίες άνω των 50,00 €')
    })

    it('strips scripts and event handlers from the operator HTML', async () => {
      const dirty = { ...COD, description: '<p>Ασφαλής πληρωμή</p><script>window.pwned = 1</script><img src="x" onerror="window.pwned = 1">' }
      const { wrapper } = await mountStep({ payWayOptions: [dirty] }, { payWay: 5 })

      expect(wrapper.text()).toContain('Ασφαλής πληρωμή')
      expect(wrapper.html()).not.toContain('<script')
      expect(wrapper.html()).not.toContain('onerror')
    })

    it('disables the choice while an order is being placed', async () => {
      const { wrapper } = await mountStep({ isSubmitting: true })

      expect(radios(wrapper).map(radio => radio.attributes('data-disabled') ?? radio.attributes('disabled'))).not.toContain(undefined)
    })
  })

  describe('what happens after paying', () => {
    it('says Viva finishes on its own secure page', async () => {
      const { wrapper } = await mountStep()

      expect(card(wrapper, 6).textContent).toContain('ασφαλή σελίδα της Viva Wallet')
    })

    it('says Stripe finishes on its own secure page', async () => {
      const { wrapper } = await mountStep({}, { payWay: 8 })

      expect(card(wrapper, 8).textContent).toContain('ασφαλή σελίδα της Stripe')
    })

    it('says nothing extra for a method that settles with the courier', async () => {
      const { wrapper } = await mountStep({}, { payWay: 5 })

      expect(wrapper.text()).not.toContain('ασφαλή σελίδα')
    })

    it('says it on the chosen card only', async () => {
      const { wrapper } = await mountStep({}, { payWay: 6 })

      expect(card(wrapper, 8).textContent).not.toContain('ασφαλή σελίδα')
    })
  })

  describe('instructions disclosure', () => {
    const trigger = (wrapper: VueWrapper) => buttonByText(wrapper, 'Οδηγίες πληρωμής')

    it('is collapsed by default and opens on demand', async () => {
      const { wrapper } = await mountStep({}, { payWay: 5 })
      expect(wrapper.text()).not.toContain('στον διανομέα')

      await trigger(wrapper)!.trigger('click')
      await flushPromises()

      expect(wrapper.text()).toContain('στον διανομέα')
    })

    it('collapses again when another method with instructions is picked', async () => {
      const { wrapper } = await mountStep({}, { payWay: 5 })
      await trigger(wrapper)!.trigger('click')
      await flushPromises()
      expect(wrapper.text()).toContain('στον διανομέα')

      await wrapper.get('[role="radio"][value="6"]').trigger('click')
      await flushPromises()

      // Left open it would show the card steps under the card's name.
      expect(wrapper.text()).not.toContain('στον διανομέα')
      expect(wrapper.text()).not.toContain('ασφαλές τραπεζικό περιβάλλον')
    })

    it('has no trigger for a method without instructions', async () => {
      const { wrapper } = await mountStep({}, { payWay: 7 })

      expect(trigger(wrapper)).toBeUndefined()
    })

    it('has no trigger for instructions an editor emptied', async () => {
      const emptied = { ...TRANSFER, instructions: '<p>&nbsp;</p>' }
      const { wrapper } = await mountStep({ payWayOptions: [VIVA, STRIPE, COD, emptied] }, { payWay: 7 })

      expect(trigger(wrapper)).toBeUndefined()
    })
  })

  describe('review', () => {
    it('reads back the contact, the delivery address and the receipt name', async () => {
      const { wrapper } = await mountStep()
      const review = wrapper.get('dl').text()

      expect(review).toContain('demo@grooveshop.space')
      expect(review).toContain('+306900000000')
      expect(review).toContain('Τσιμισκή 45, 54622 Θεσσαλονίκη')
      expect(review).toContain('Δήμος Δοκιμής')
    })
  })

  // The order's newsletter box sits in the Review card, above the terms
  // notice, while the store can honour a subscription (the page passes the
  // consent sentence, or null).
  describe('newsletter', () => {
    it('offers the box unticked, in the store\'s consent sentence, and reports a tick to the page', async () => {
      const consent = newsletterConsent('el')
      const { wrapper } = await mountStep({ newsletterConsent: consent })

      const box = wrapper.get('[role="checkbox"]')
      expect(box.attributes('aria-checked')).toBe('false')
      expect(wrapper.text()).toContain(`${consent.before}${consent.privacy}${consent.after}`)
      await box.trigger('click')

      expect(wrapper.emitted('update:newsletterWanted')).toEqual([[true]])
    })

    it('offers no box when the store cannot honour a subscription', async () => {
      const { wrapper } = await mountStep({ newsletterConsent: null })

      expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)
    })
  })

  it('leaves Back and Pay to the page', async () => {
    const { wrapper } = await mountStep()

    expect(buttonByText(wrapper, 'Πίσω')).toBeUndefined()
    expect(wrapper.find('button[type="submit"]').exists()).toBe(false)
  })
})

/**
 * Placing the order: the page's Pay button submits the step's form. It
 * validates the pay way, places nothing twice, and shows the terms
 * notice linking the terms of use and the privacy policy.
 */
describe('Checkout/StepPayment, submitted', () => {
  const C = StepPayment

  const mountStep = (overrides: Record<string, unknown> = {}, form: Partial<CheckoutFormState> = {}) =>
    mountSuspended(C, {
      route: false,
      props: {
        formState: reactive(makeCheckoutForm({ ...FORM, ...form })),
        schema: z.object({ payWay: z.number().min(1) }),
        payWayOptions: [VIVA, STRIPE, COD, TRANSFER],
        isSubmitting: false,
        newsletterConsent: null,
        newsletterWanted: false,
        ...overrides,
      },
    })

  it('shows the terms notice linking the terms of use and the privacy policy in a new tab, with no checkbox', async () => {
    const wrapper = await mountStep()

    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Με την παραγγελία αποδέχεστε τους Όρους χρήσης. Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την Πολιτική απορρήτου.')
    const links = wrapper.findAll('a[target="_blank"]').map(link => [link.text(), link.attributes('href')])
    expect(links).toEqual([
      ['Όρους χρήσης', '/terms-of-use'],
      ['Πολιτική απορρήτου', '/privacy-policy'],
    ])
  })

  it('reminds of the legal guarantee above the terms notice', async () => {
    setTenant()
    setTenantFeatures({ cart: true })
    const wrapper = await mountStep()

    const reminder = wrapper.get('[data-testid="legal-guarantee-reminder"]')
    const notice = wrapper.findAll('p').find(p => p.text().startsWith('Με την παραγγελία'))!
    expect(reminder.element.compareDocumentPosition(notice.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('links the legal texts that changed above the terms notice', async () => {
    const wrapper = await mountStep({ legalTextsChanged: ['privacy'] })

    const alert = wrapper.get('[data-testid="checkout-legal-changed"]')
    expect(alert.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([['Πολιτική απορρήτου', '/privacy-policy']])
  })

  it('emits submit for a valid pay way without a terms checkbox', async () => {
    const wrapper = await mountStep()

    await submitForm(wrapper)

    expect(wrapper.emitted('submit')).toHaveLength(1)
  })

  it('validates the pay way before emitting submit', async () => {
    const wrapper = await mountStep({}, { payWay: undefined })

    await submitForm(wrapper)

    expect(wrapper.emitted('submit')).toBeUndefined()
  })

  it('does nothing while an order is already being placed', async () => {
    const wrapper = await mountStep({ isSubmitting: true })

    await submitForm(wrapper)

    expect(wrapper.emitted('submit')).toBeUndefined()
  })
})
