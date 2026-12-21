import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import NewsletterOptIn from '~/components/Checkout/NewsletterOptIn.vue'
import source from '~/components/Checkout/NewsletterOptIn.vue?raw'
import { newsletterConsent } from '~~/shared/i18n/newsletterConsent'
import { componentTexts } from '~~/test/helpers/componentTexts'

/**
 * The checkout's newsletter box: the consent sentence Django keeps as the
 * proof, its privacy-policy link opening apart from the checkout, marked
 * optional, and ticked only by the shopper.
 */
describe('Checkout/NewsletterOptIn', () => {
  const texts = componentTexts(source, 'NewsletterOptIn.vue')
  const consent = newsletterConsent('el')
  const mount = (wanted: boolean) => mountSuspended(NewsletterOptIn, {
    route: false,
    props: { consent, modelValue: wanted },
  })

  it('reads the consent sentence, links the privacy policy in a new tab and says it is optional', async () => {
    const wrapper = await mount(false)

    expect(wrapper.get('label').text()).toBe(`${consent.before}${consent.privacy}${consent.after} ${texts.t('optional')}`)
    const link = wrapper.get('a')
    expect([link.text(), link.attributes('href'), link.attributes('target')]).toEqual([consent.privacy, '/privacy-policy', '_blank'])
  })

  it('is unticked until the shopper ticks it', async () => {
    const wrapper = await mount(false)
    const box = wrapper.get('[role="checkbox"]')

    expect(box.attributes('aria-checked')).toBe('false')
    await box.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
  })
})
