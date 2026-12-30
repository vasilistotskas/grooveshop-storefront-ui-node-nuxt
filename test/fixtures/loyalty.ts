import type {
  CustomerLoyaltySummary,
  LoyaltyTier,
  PaginatedPointsTransactionList,
  PointsTransaction,
  ProductPoints,
  ReadingStreak,
} from '~~/shared/openapi/types.gen'
import type { LoyaltySettings } from '~~/shared/types/loyaltySettings'
import { FIXTURE_TIMESTAMP } from './product'

/**
 * A `LoyaltyTier` as Django serialises it, valid against the generated
 * `zLoyaltyTier` (proved by `test/unit/fixtures/loyalty.spec.ts`).
 *
 * Defaults: id 1, "Χάλκινο" / "Bronze" from level 1 with no multiplier
 * (`pointsMultiplier: 1`), no icon.
 */
export function makeTier(overrides: Partial<LoyaltyTier> = {}): LoyaltyTier {
  return {
    id: 1,
    translations: {
      el: { name: 'Χάλκινο', description: 'Η πρώτη βαθμίδα' },
      en: { name: 'Bronze', description: 'The first tier' },
    },
    requiredLevel: 1,
    pointsMultiplier: 1,
    icon: null,
    mainImagePath: '',
    iconFilename: '',
    ...overrides,
  }
}

/**
 * The `/api/loyalty/summary` payload, valid against `zCustomerLoyaltySummary`.
 *
 * Defaults: 1500 points, level 2 on 1500 XP, no tier yet, 500 XP to the
 * next tier, and no reading reward (the store has it off).
 */
export function makeSummary(overrides: Partial<CustomerLoyaltySummary> = {}): CustomerLoyaltySummary {
  return {
    pointsBalance: 1500,
    totalXp: 1500,
    level: 2,
    tier: null,
    pointsToNextTier: 500,
    streak: null,
    ...overrides,
  }
}

/**
 * The reading streak of a store that rewards it, as the summary and both
 * `/api/loyalty/streak/*` routes serve it, valid against `zReadingStreak`.
 *
 * Defaults: 3 of 7 days, one missed day forgiven, 50 points, not read today,
 * the badge off.
 */
export function makeReadingStreak(overrides: Partial<ReadingStreak> = {}): ReadingStreak {
  return {
    days: 3,
    longest: 3,
    graceUsed: 0,
    completed: false,
    readToday: false,
    showBadge: false,
    target: 7,
    graceDays: 1,
    points: 50,
    badge: 'Διαβάζω καθημερινά',
    ...overrides,
  }
}

/**
 * One `PointsTransaction`, valid against `zPointsTransaction`.
 *
 * Defaults: id 1, +100 points EARNed on order 1001, at
 * `FIXTURE_TIMESTAMP`.
 */
export function makeTransaction(overrides: Partial<PointsTransaction> = {}): PointsTransaction {
  return {
    id: 1,
    points: 100,
    transactionType: 'EARN',
    referenceOrder: 1001,
    description: 'Πόντοι από την παραγγελία #1001',
    createdAt: FIXTURE_TIMESTAMP,
    ...overrides,
  }
}

/**
 * A page of the `/api/loyalty/transactions` list, valid against
 * `zPaginatedPointsTransactionList`. `results` are `makeTransaction`
 * overrides; `count` defaults to their number and `totalPages` to one
 * page of `pageSize` (12, Django's default for this list).
 */
export function makeTransactionPage(
  results: Partial<PointsTransaction>[] = [{}],
  overrides: Partial<Omit<PaginatedPointsTransactionList, 'results'>> = {},
): PaginatedPointsTransactionList {
  const rows = results.map((row, index) => makeTransaction({ id: index + 1, ...row }))
  const pageSize = overrides.pageSize ?? 12
  const count = overrides.count ?? rows.length
  return {
    links: { next: null, previous: null },
    count,
    totalPages: Math.max(1, Math.ceil(count / pageSize)),
    pageSize,
    pageTotalResults: rows.length,
    page: 1,
    results: rows,
    ...overrides,
  }
}

/**
 * The `/api/loyalty/product/:id/points` preview, valid against
 * `zProductPoints`. Defaults: product 1, 24 points, no tier multiplier.
 */
export function makeProductPoints(overrides: Partial<ProductPoints> = {}): ProductPoints {
  return {
    productId: 1,
    potentialPoints: 24,
    tierMultiplierApplied: false,
    ...overrides,
  }
}

/**
 * The storefront's own `LoyaltySettings` (`shared/types/loyaltySettings.ts`),
 * which `useLoyaltySettings` parses from the public settings payload, so
 * there is no generated schema to parse it against; the interface is the
 * contract. `makePublicValues` carries the same figures in the payload.
 *
 * Defaults: 100 points per euro, 1 point per euro earned, no expiry, no
 * bonus, no tier multipliers, no reading reward, 1000 XP per level.
 */
export function makeLoyaltySettings(overrides: Partial<LoyaltySettings> = {}): LoyaltySettings {
  return {
    redemptionRatioEur: 100,
    pointsFactor: 1,
    tierMultiplierEnabled: false,
    pointsExpirationDays: 0,
    newCustomerBonusEnabled: false,
    newCustomerBonusPoints: 0,
    quizPoints: 0,
    quizDailyLimit: 1,
    streakPoints: 0,
    streakDays: 7,
    streakGraceDays: 1,
    xpPerLevel: 1000,
    ...overrides,
  }
}
