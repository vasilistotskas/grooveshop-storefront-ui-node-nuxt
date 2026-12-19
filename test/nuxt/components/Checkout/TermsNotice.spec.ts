import { describe, it, expect, vi, beforeEach } from 'vitest'
import { computed } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import TermsNotice from '~/components/Checkout/TermsNotice.vue'
import WebsideTermsNotice from '~/components/variants/webside/Checkout/TermsNotice.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { makePublicValues } from '~~/test/fixtures/publicValues'
import type { PublicValues } from '~~/shared/openapi/types.gen'

/**
 * The checkout's terms notice in both designs: tells the shopper that
 * placing the order accepts the terms of use and points to the privacy
 * policy (information, not a term), each linked in a new tab (so the cart
 * and the filled-in form stay where they are), with no checkbox, and gives
 * the withdrawal information: the period, who pays the return, where the
 * function is.
 */
const store = vi.hoisted(() => ({ values: null as PublicValues | null, withdrawalPeriodDays: null as number | null }))
mockNuxtImport('useStoreSettings', () => () => ({
  values: computed(() => store.values),
  withdrawalPeriodDays: computed(() => store.withdrawalPeriodDays),
}))

const TERMS = 'Με την παραγγελία αποδέχεστε τους Όρους χρήσης. Για το πώς επεξεργαζόμαστε τα στοιχεία σας, δείτε την Πολιτική απορρήτου.'
/** Art. 6(1)(h): where the withdrawal function is, in its locked words. */
const WHERE = 'Μπορείτε να υπαναχωρήσετε από τη σύμβαση με τον σύνδεσμο «Υπαναχώρηση από τη σύμβαση εδώ» στο κάτω μέρος των σελίδων του καταστήματος'
const NOTICE = `${WHERE} και, για παραγγελία λογαριασμού, από τη σελίδα της παραγγελίας.`

describe.each(trees(TermsNotice, WebsideTermsNotice))('$tree Checkout/TermsNotice', ({ C }) => {
  beforeEach(() => {
    store.values = makePublicValues()
    store.withdrawalPeriodDays = 14
  })

  it('shows the notice and links the terms of use and the privacy policy in a new tab', async () => {
    setTenantFeatures({ customerAccounts: true })
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)
    expect(wrapper.text()).toBe(`${TERMS} Έχετε δικαίωμα υπαναχώρησης εντός 14 ημερών από την παραλαβή, χωρίς αιτιολογία. ${NOTICE}`)

    const links = wrapper.findAll('a').map(link => [link.text(), link.attributes('href'), link.attributes('target')])
    expect(links).toEqual([
      ['Όρους χρήσης', '/terms-of-use', '_blank'],
      ['Πολιτική απορρήτου', '/privacy-policy', '_blank'],
    ])
  })

  it('names no order page on a store without customer accounts', async () => {
    setTenantFeatures({ customerAccounts: false })
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toBe(`${TERMS} Έχετε δικαίωμα υπαναχώρησης εντός 14 ημερών από την παραλαβή, χωρίς αιτιολογία. ${WHERE}.`)
  })

  // The period is Django's own computation (the legal minimum, lengthened by
  // the store's return window): the notice states it as served.
  it.each([14, 30, 60])('states the %i days Django serves as the withdrawal period', async (days) => {
    store.withdrawalPeriodDays = days
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toContain(`Έχετε δικαίωμα υπαναχώρησης εντός ${days} ημερών από την παραλαβή, χωρίς αιτιολογία. ${WHERE}`)
  })

  it.each([
    { returnFees: 'customer' as const, sentence: 'Τα έξοδα επιστροφής βαρύνουν εσάς.' },
    { returnFees: 'free' as const, sentence: 'Τα έξοδα επιστροφής τα αναλαμβάνουμε εμείς.' },
  ])('says who pays the return when the store has said: $returnFees', async ({ returnFees, sentence }) => {
    store.values = makePublicValues({ returnFees })
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toContain(`χωρίς αιτιολογία. ${sentence} ${WHERE}`)
  })

  it('says nothing of who pays the return when the store has not said', async () => {
    store.values = makePublicValues({ returnFees: '' })
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).not.toContain('Τα έξοδα επιστροφής')
  })

  it('shows no changed-texts alert while nothing changed', async () => {
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.find('[data-testid="checkout-legal-changed"]').exists()).toBe(false)
  })

  // A text that changed while the shopper completed the order is linked
  // above the notice, for them to read before placing the order again.
  it('links each legal text that changed, in a new tab, above the notice', async () => {
    const wrapper = await mountSuspended(C, { route: false, props: { changed: ['privacy', 'terms'] } })

    const alert = wrapper.find('[data-testid="checkout-legal-changed"]')
    expect(alert.text()).toBe('Άλλαξαν όσο ολοκληρώνατε την παραγγελία. Διαβάστε τα πριν την υποβάλετε:Πολιτική απορρήτουΌροι χρήσης')
    const links = alert.findAll('a').map(link => [link.text(), link.attributes('href'), link.attributes('target')])
    expect(links).toEqual([
      ['Πολιτική απορρήτου', '/privacy-policy', '_blank'],
      ['Όροι χρήσης', '/terms-of-use', '_blank'],
    ])
    expect(wrapper.text()).toContain(TERMS)
  })

  it('states no period and no fees when the store\'s settings could not be read', async () => {
    store.values = null
    store.withdrawalPeriodDays = null
    setTenantFeatures({ customerAccounts: true })
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.text()).toBe(`${TERMS} ${NOTICE}`)
  })
})

describe('Checkout/TermsNotice in English', () => {
  it.each([
    { C: TermsNotice, tree: 'default' },
    { C: WebsideTermsNotice, tree: 'webside' },
  ])('reads in English in the $tree tree, with the English withdrawal information', async ({ C }) => {
    const { $i18n } = useNuxtApp()
    store.values = makePublicValues({ returnWindowDays: 30, returnFees: 'free' })
    store.withdrawalPeriodDays = 30
    setTenant({ availableLocales: ['el', 'en'] })
    setTenantFeatures({ customerAccounts: false })

    await $i18n.setLocale('en')
    try {
      const wrapper = await mountSuspended(C, { route: false })

      expect(wrapper.text()).toBe('By placing your order you accept the Terms of use. How we use your data is explained in our Privacy policy. You may withdraw within 30 days of receipt, without giving a reason. We pay the cost of returning the goods. You can withdraw from the contract with the “Withdraw from contract here” link at the foot of the store\'s pages.')
    }
    finally {
      await $i18n.setLocale('el')
    }
  })

  it.each([
    { C: TermsNotice, tree: 'default' },
    { C: WebsideTermsNotice, tree: 'webside' },
  ])('names the changed texts in English in the $tree tree', async ({ C }) => {
    const { $i18n } = useNuxtApp()
    store.values = makePublicValues()
    store.withdrawalPeriodDays = 14
    setTenant({ availableLocales: ['el', 'en'] })

    await $i18n.setLocale('en')
    try {
      const wrapper = await mountSuspended(C, { route: false, props: { changed: ['terms'] } })

      const alert = wrapper.find('[data-testid="checkout-legal-changed"]')
      expect(alert.text()).toBe('These changed while you were completing your order. Read them before you place it:Terms of use')
      expect(alert.find('a').attributes('href')).toBe('/en/terms-of-use')
    }
    finally {
      await $i18n.setLocale('el')
    }
  })
})
