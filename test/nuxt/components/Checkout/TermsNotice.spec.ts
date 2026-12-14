import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import TermsNotice from '~/components/Checkout/TermsNotice.vue'
import WebsideTermsNotice from '~/components/variants/webside/Checkout/TermsNotice.vue'
import { trees } from '~~/test/helpers/trees'

/**
 * The checkout's terms notice in both designs: tells the shopper that
 * placing the order accepts the terms of use and the privacy policy,
 * each linked in a new tab (so the cart and the filled-in form stay
 * where they are), with no checkbox, and says where the withdrawal
 * function is.
 */
/** Art. 6(1)(h): where the withdrawal function is, in its locked words. */
const NOTICE = 'Μπορείτε να υπαναχωρήσετε από τη σύμβαση με τον σύνδεσμο «Υπαναχώρηση από τη σύμβαση εδώ» στο κάτω μέρος των σελίδων του καταστήματος και, για παραγγελία λογαριασμού, από τη σελίδα της παραγγελίας.'

describe.each(trees(TermsNotice, WebsideTermsNotice))('$tree Checkout/TermsNotice', ({ C }) => {
  it('shows the notice and links the terms of use and the privacy policy in a new tab', async () => {
    const wrapper = await mountSuspended(C, { route: false })

    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false)
    expect(wrapper.text()).toBe(`Με την παραγγελία αποδέχεστε τους Όρους χρήσης και την Πολιτική απορρήτου. ${NOTICE}`)

    const links = wrapper.findAll('a').map(link => [link.text(), link.attributes('href'), link.attributes('target')])
    expect(links).toEqual([
      ['Όρους χρήσης', '/terms-of-use', '_blank'],
      ['Πολιτική απορρήτου', '/privacy-policy', '_blank'],
    ])
  })
})
