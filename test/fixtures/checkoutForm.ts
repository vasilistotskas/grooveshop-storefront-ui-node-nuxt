import { emptyCheckoutForm } from '~/utils/checkoutForm'
import type { CheckoutFormState } from '~/utils/checkoutForm'

/** The checkout's form with what a spec fills in, the rest as the page starts it. */
export const makeCheckoutForm = (overrides: Partial<CheckoutFormState> = {}): CheckoutFormState => ({
  ...emptyCheckoutForm(),
  ...overrides,
})
