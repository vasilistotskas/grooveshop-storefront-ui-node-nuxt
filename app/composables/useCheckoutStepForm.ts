/**
 * How the checkout page moves forward, in every design: a native `submit` of
 * the active step's form, whoever asks for it (the page's button, Enter in a
 * field, the stepper, the retry of the failure and the stock alert). The step's form validates
 * and says what follows (its `@submit` and `@error`), so no way forward goes
 * round its rules.
 *
 * Native, never `UForm`'s own `submit()`: that one runs the form without the
 * event, and Facebook's and Instagram's in-app browsers save what a shopper
 * typed only when they see the event.
 */
export function useCheckoutStepForm(currentStep: Ref<number>) {
  const formId = computed(() => CHECKOUT_STEP_FORM_ID[currentStep.value as CheckoutStep])
  const live = ref(false)
  onHydrated(() => {
    live.value = true
  })

  /**
   * What makes the page's button, which is outside the form, its submit
   * button. Not before the page has hydrated: with nothing listening yet, a
   * submit would post the shopper's details to the page and reload it.
   */
  const submitButton = computed(() => ({
    type: live.value ? 'submit' as const : 'button' as const,
    form: formId.value,
  }))

  /** Submits the step from anything that is not its button. */
  function submitStep() {
    const form = document.getElementById(formId.value)
    // A step can show a retry prompt in place of its form.
    if (form instanceof HTMLFormElement) form.requestSubmit()
  }

  /**
   * A step picked on the stepper: a jump back is free (its checks passed
   * already), one forward submits the active step like the button does.
   */
  function onStepSelect(target: number | string | undefined) {
    if (typeof target !== 'number' || target === currentStep.value) return
    if (target < currentStep.value) currentStep.value = target
    else submitStep()
  }

  return { submitButton, submitStep, onStepSelect }
}
