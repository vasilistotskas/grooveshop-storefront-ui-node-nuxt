import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PayWayNote from '~/components/Checkout/PayWayNote.vue'

/**
 * The pay way's note on the thank-you page: the markup it is handed,
 * already cleaned by `useCheckoutSuccess`, drawn as markup.
 */
describe('Checkout/PayWayNote', () => {
  it('draws the note as markup, not as text', async () => {
    const html = '<p>Κατάθεσε στο:</p><ol><li>IBAN GR00</li></ol><p><a href="https://example.com">Οδηγίες</a></p>'

    const wrapper = await mountSuspended(PayWayNote, { route: false, props: { html } })

    expect(wrapper.element.innerHTML).toBe(html)
  })
})
