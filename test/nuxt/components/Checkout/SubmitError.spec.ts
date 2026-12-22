import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SubmitError from '~/components/Checkout/SubmitError.vue'
import source from '~/components/Checkout/SubmitError.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'

/** The refusal's full round trip is `Storefront/CheckoutSubmitFailure.spec.ts`. */
const texts = componentTexts(source, 'SubmitError.vue')
const REFUSED = {
  title: 'Refused',
  description: '',
  fieldErrors: [],
  serverFault: false,
  paymentInProgress: { retryAfterSeconds: 10, orderUuid: null },
}

describe('Checkout/SubmitError', () => {
  it.each([
    ['the wait is over but the order cannot be placed from this step', 0, false, '', 0],
    ['the wait is over', 0, true, texts.t('open'), 1],
  ])('when %s', async (_when, retryWait, canRetry, announced, retries) => {
    const wrapper = await mountSuspended(SubmitError, { props: { error: REFUSED, retryWait, canRetry }, route: false })

    await wrapper.findAll('button').find(button => button.text() === texts.t('retry'))!.trigger('click')

    expect(wrapper.emitted('retry') ?? []).toHaveLength(retries)
    expect(wrapper.get('[role="status"]').text()).toBe(announced)
  })
})
