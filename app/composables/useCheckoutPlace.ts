/**
 * Where the shopper stands once the checkout shows something else, in every
 * design: another step, the online payment view, or the payment step again
 * after it. The control that was pressed left with what it stood in, and the
 * browser then drops the focus to the page's body.
 *
 * The focus goes to the open step of the stepper; the payment view takes it on
 * its own heading as it opens (`focusPlace`). The page goes to its top: on a
 * phone the button is under the summary, and the page would stay at its end.
 * Not `scrollIntoView`: the sticky header covers what it brings to the edge.
 *
 * The page puts the `ref` on an element that holds its stepper.
 */
export function useCheckoutPlace(currentStep: Ref<number>, awaitsOnlinePayment: Ref<boolean>) {
  const checkout = useTemplateRef<HTMLElement>('checkout')

  watch([currentStep, awaitsOnlinePayment], ([, paying]) => {
    if (!paying) {
      const step = checkout.value!.querySelector<HTMLElement>('[aria-current]')!
      // The open step is a button in one stepper and plain words in the other.
      focusPlace(step.querySelector('button') ?? step)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, { flush: 'post' })
}
