/**
 * How a store takes payment, in the words the shopper reads at checkout: each
 * active pay way's name once (card payments through two processors share a
 * key, and the shopper is told how they can pay, not by whom), then the gift
 * card where the store sells them (`giftCard`, its name; `null` when it does
 * not).
 */
export function acceptedPayments(
  payWays: ReadonlyArray<{ key?: string | null }>,
  name: (key: string) => string,
  giftCard: string | null,
): string[] {
  return [...new Set([
    ...payWays.flatMap(payWay => payWay.key ? [name(payWay.key)] : []),
    ...(giftCard ? [giftCard] : []),
  ])]
}
