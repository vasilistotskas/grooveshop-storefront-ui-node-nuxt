/**
 * The icon a pay way wears where it has no picture of its own, by how its
 * money changes hands (`PayWay.settlement`): the checkout's pay-way cards and
 * the product page's payment marks draw the same one.
 */
export const SETTLEMENT_ICONS = {
  online: 'i-lucide-credit-card',
  courier_cash: 'i-lucide-banknote',
  carrier_terminal: 'i-lucide-package',
  offline_transfer: 'i-lucide-landmark',
} as const satisfies Record<SettlementEnum, string>
