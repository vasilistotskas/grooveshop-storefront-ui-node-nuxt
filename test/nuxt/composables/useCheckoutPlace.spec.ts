import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ProgressSteps from '~/components/Checkout/ProgressSteps.vue'
import Steps from '~/components/Steps.vue'

/**
 * The page's part of a change of view, with each stepper a design draws. The
 * payment view's own part, and both in a browser, which alone drops the focus
 * with a control that leaves: `test/browser/checkoutPayment.spec.ts`.
 */
const STEPPERS = [
  { stepper: 'the platform\'s', draw: (step: number) => h(ProgressSteps, { current: step, paymentChosen: false }) },
  { stepper: 'webside\'s', draw: (step: number) => h(Steps, { modelValue: step, linear: false, items: [{ title: 'Στοιχεία' }, { title: 'Αποστολή' }, { title: 'Πληρωμή' }] }) },
]

describe.each(STEPPERS)('useCheckoutPlace with $stepper stepper', ({ draw }) => {
  const scrollTo = vi.fn()
  beforeEach(() => {
    vi.stubGlobal('scrollTo', scrollTo)
  })

  const checkout = async () => {
    const step = ref(1)
    const paying = ref(false)
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        useCheckoutPlace(step, paying)
        return () => h('div', { ref: 'stepper' }, [draw(step.value)])
      },
    }), { route: false, attachTo: document.body })
    return { wrapper, step, paying }
  }
  const focused = () => document.activeElement?.closest('[aria-current]')?.textContent

  it('puts the focus on the open step after a step, forward and back, and none as the page opens', async () => {
    const { step } = await checkout()
    expect([focused(), scrollTo.mock.calls.length]).toEqual([undefined, 0])

    step.value = 0
    await nextTick()
    expect(focused()).toContain('Στοιχεία')

    step.value = 1
    await nextTick()
    expect(focused()).toContain('Αποστολή')
    expect(scrollTo.mock.calls).toEqual([[{ top: 0, behavior: 'instant' }], [{ top: 0, behavior: 'instant' }]])
  })

  it('leaves the focus to the payment view as it opens, and takes it back to the step after it', async () => {
    const { step, paying } = await checkout()
    step.value = 2
    await nextTick()
    const field = document.body.appendChild(document.createElement('input'))
    field.focus()

    paying.value = true
    await nextTick()
    expect(document.activeElement).toBe(field)
    field.remove()

    paying.value = false
    await nextTick()
    expect(focused()).toContain('Πληρωμή')
    expect(scrollTo).toHaveBeenCalledTimes(3)
  })
})
