import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ConsentOptIn from '~/components/Checkout/ConsentOptIn.vue'
import source from '~/components/Checkout/ConsentOptIn.vue?raw'
import { newsletterConsent } from '~~/shared/i18n/newsletterConsent'
import { componentTexts } from '~~/test/helpers/componentTexts'

/**
 * A consent box of the checkout: the consent sentence Django keeps as the
 * proof, its privacy-policy link opening apart from the checkout, marked
 * optional, and ticked only by the shopper.
 */
describe('Checkout/ConsentOptIn', () => {
  const texts = componentTexts(source, 'ConsentOptIn.vue')
  const consent = newsletterConsent('el')
  const mount = (wanted: boolean) => mountSuspended(ConsentOptIn, {
    route: false,
    props: { consent, name: 'newsletter', modelValue: wanted },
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
