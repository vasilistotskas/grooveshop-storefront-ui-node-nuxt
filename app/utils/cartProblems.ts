/**
 * What the cart's answer lets the page say of a line: its product is switched
 * off (`active`), there is none in stock, or fewer than the line asks for
 * (`stock`). The checkout's own check knows more: what other carts hold, what the
 * shopper's own unpaid order holds, a product that was deleted. Django's own word
 * on a line is grooveshop-django-api#1472.
 */
export const CART_LINE_PROBLEMS = ['not_sold', 'sold_out', 'short'] as const
export type CartLineProblem = (typeof CART_LINE_PROBLEMS)[number]

/** The one thing to say of a line, or `null`. A product that is not sold says so whatever its stock. */
export function cartLineProblem({ product, quantity = 0 }: Pick<CartItem, 'product' | 'quantity'>): CartLineProblem | null {
  if (!product.active) return 'not_sold'
  if (product.stock === 0) return 'sold_out'
  return quantity > product.stock ? 'short' : null
}
