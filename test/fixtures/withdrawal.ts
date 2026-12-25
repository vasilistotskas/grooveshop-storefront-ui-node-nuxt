import type { GiftCardWithdrawal, GiftCardWithdrawalOffer, OrderWithdrawal, OrderWithdrawalEligibility } from '~~/shared/openapi/types.gen'

/**
 * What Django answers the withdrawal lookup and the eligibility read with,
 * valid against the generated `zOrderWithdrawalEligibility`
 * (`test/unit/fixtures/withdrawal.spec.ts`): two lines open, one of them
 * with two units, the order delivered.
 */
export function makeWithdrawalEligibility(overrides: Partial<OrderWithdrawalEligibility> = {}): OrderWithdrawalEligibility {
  return {
    deadline: '2026-12-28',
    lines: [
      { item: 11, name: 'Κεραμική κούπα', quantity: 2 },
      { item: 12, name: 'Λινή πετσέτα', quantity: 1 },
    ],
    ...overrides,
  }
}

/**
 * A recorded statement as Django serialises it (`zOrderWithdrawal`): one mug
 * of the order `makeWithdrawalEligibility` describes.
 */
export function makeWithdrawal(overrides: Partial<OrderWithdrawal> = {}): OrderWithdrawal {
  return {
    id: 5,
    orderId: 3,
    fullName: 'Μαρία Παπαδοπούλου',
    email: 'maria@example.com',
    reason: '',
    status: 'submitted',
    statusDisplay: 'Υποβλήθηκε',
    submittedAt: '2026-12-14T09:30:00+02:00',
    lines: [{ item: 11, name: 'Κεραμική κούπα', quantity: 1 }],
    ...overrides,
  }
}

/**
 * What is open on a gift card purchase (`zGiftCardWithdrawalOffer`): 50 € of
 * which orders used 20 €.
 */
export function makeGiftCardWithdrawalOffer(overrides: Partial<GiftCardWithdrawalOffer> = {}): GiftCardWithdrawalOffer {
  return { deadline: '2027-01-07', amount: 50, refundAmount: 30, currency: 'EUR', ...overrides }
}

/** A recorded statement (`zGiftCardWithdrawal`) on the purchase `makeGiftCardWithdrawalOffer` describes. */
export function makeGiftCardWithdrawal(overrides: Partial<GiftCardWithdrawal> = {}): GiftCardWithdrawal {
  return {
    id: 7,
    purchaseId: 12,
    fullName: 'Μαρία Παπαδοπούλου',
    email: 'maria@example.com',
    reason: '',
    status: 'SUBMITTED',
    statusDisplay: 'Υποβλήθηκε',
    submittedAt: '2026-12-24T09:30:00+02:00',
    refundAmount: 30,
    currency: 'EUR',
    ...overrides,
  }
}
