import { describe, it, expect, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SuccessSignIn from '~/components/Checkout/SuccessSignIn.vue'
import source from '~/components/Checkout/SuccessSignIn.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

// Only the route matters: the page itself would load the whole confirmation.
vi.mock('~/pages/checkout/success/index.vue', () => ({ default: { render: () => null } }))

/**
 * The thank-you page of an order an account holds now, opened signed out:
 * it says why it shows no order and signs the shopper in, back to this
 * page, in the page's language.
 */
describe('Checkout/SuccessSignIn', () => {
  const texts = componentTexts(source, 'SuccessSignIn.vue')

  it('says the order is in an account and signs in back to this page', async () => {
    const wrapper = await mountSuspended(SuccessSignIn, { route: '/checkout/success' })

    expect(wrapper.get('h1').text()).toBe(texts.t('title'))
    expect(wrapper.get('p').text()).toBe(texts.t('lead'))
    const link = wrapper.get('a')
    expect([link.text(), link.attributes('href')]).toEqual([texts.t('sign_in'), '/account/login?next=/checkout/success'])
  })

  it('keeps the page\'s language', async () => {
    const wrapper = await mountSuspended(SuccessSignIn, { route: '/en/checkout/success' })

    expect(wrapper.get('a').attributes('href')).toBe('/en/account/login?next=/en/checkout/success')
  })
})
