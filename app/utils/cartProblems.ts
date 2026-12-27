/**
 * Why the checkout refuses a cart line, as Django judges it
 * (`CheckoutValidation.validate_cart_for_checkout`): the product was switched
 * off while it lay in the cart, there is none left, or fewer than the line asks for.
 */
export const CART_LINE_PROBLEMS = ['not_sold', 'sold_out', 'short'] as const
export type CartLineProblem = (typeof CART_LINE_PROBLEMS)[number]

/** The one thing to say of a line, or `null`. A product that is not sold says so whatever its stock. */
export function cartLineProblem({ product, quantity = 0 }: Pick<CartItem, 'product' | 'quantity'>): CartLineProblem | null {
  if (!product.active) return 'not_sold'
  if (product.stock === 0) return 'sold_out'
  return quantity > product.stock ? 'short' : null
}
