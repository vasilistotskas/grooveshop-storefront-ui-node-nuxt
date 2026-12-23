import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'

/**
 * The button and the stepper are driven through the real checkout pages in
 * `components/Storefront/CheckoutStepForm.spec.ts`; here is what only the
 * composable can show: the server's render, and a step without a form.
 */
const Button = defineComponent({
  setup() {
    const { submitButton } = useCheckoutStepForm(ref(0))
    return () => h('button', submitButton.value)
  },
})

describe('useCheckoutStepForm', () => {
  // With no script listening yet, a submit posts the shopper's details to the
  // page and reloads it; a plain button does nothing.
  it('serves a button that submits nothing until the page has hydrated', async () => {
    expect(await renderToString(createSSRApp(Button))).toBe('<button type="button" form="checkout-details-form"></button>')

    const wrapper = await mountSuspended(Button, { route: false })
    expect(wrapper.get('button').attributes()).toMatchObject({ type: 'submit', form: 'checkout-details-form' })
  })

  it('stays put when the stepper asks for the next step and this one shows no form', async () => {
    const step = ref(1)
    const { onStepSelect } = useCheckoutStepForm(step)

    onStepSelect(2)
    expect(step.value).toBe(1)

    onStepSelect(0)
    expect(step.value).toBe(0)
  })
})
