/**
 * What keeps a cart line from the checkout, by Django's own word on it, which its
 * checkout judges by too: whether the store still sells the product
 * (`isPurchasable`) and how many units this cart can have (`availableQuantity`).
 * Never by the product's `active` or `stock`: they leave out a deleted product,
 * what other carts hold, and what the shopper's own unpaid order gives back.
 */
export const CART_LINE_PROBLEMS = ['not_sold', 'sold_out', 'short'] as const
export type CartLineProblem = (typeof CART_LINE_PROBLEMS)[number]

/** The one thing to say of a line, or `null`. A product that is not sold has no units either, and says the first. */
export function cartLineProblem({ isPurchasable, availableQuantity, quantity = 0 }: Pick<CartItem, 'isPurchasable' | 'availableQuantity' | 'quantity'>): CartLineProblem | null {
  if (!isPurchasable) return 'not_sold'
  if (availableQuantity === 0) return 'sold_out'
  return quantity > availableQuantity ? 'short' : null
}
