import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { h } from 'vue'
import SuccessAccount from '~/components/Checkout/SuccessAccount.vue'
import source from '~/components/Checkout/SuccessAccount.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

/**
 * The thank-you page's account offer: it names the order's email and
 * draws the design's own sign-up form inside it.
 */
describe('Checkout/SuccessAccount', () => {
  const texts = componentTexts(source, 'SuccessAccount.vue')

  it('offers an account with the order\'s email around the design\'s sign-up form', async () => {
    const wrapper = await mountSuspended(SuccessAccount, {
      route: false,
      props: { email: 'buyer@example.com' },
      slots: { default: () => h('form', { 'data-testid': 'signup' }) },
    })

    expect(wrapper.get('h2').text()).toBe(texts.t('title'))
    expect(wrapper.get('p').text()).toBe(texts.t('lead', { email: 'buyer@example.com' }))
    expect(wrapper.find('[data-testid="signup"]').exists()).toBe(true)
  })
})
