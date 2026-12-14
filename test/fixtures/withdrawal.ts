import type { OrderWithdrawal, OrderWithdrawalEligibility } from '~~/shared/openapi/types.gen'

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
