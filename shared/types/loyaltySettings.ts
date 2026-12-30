/**
 * Loyalty system configuration settings
 *
 * These settings control the behavior of the loyalty points system
 * and are read from the store's public settings (`useLoyaltySettings`).
 * Whether the programme is on is a store feature, never a field here.
 */
export interface LoyaltySettings {
  /** Points needed per 1 EUR discount (e.g., 100 points = 1 EUR) */
  redemptionRatioEur: number

  /** Points earned per 1 EUR spent (e.g., 1.0 = 1 point per EUR) */
  pointsFactor: number

  /** Whether tier-based point multipliers are enabled */
  tierMultiplierEnabled: boolean

  /** Days until points expire (0 = never expire) */
  pointsExpirationDays: number

  /** Whether new customer bonus is enabled */
  newCustomerBonusEnabled: boolean

  /** Bonus points awarded to new customers on first order */
  newCustomerBonusPoints: number

  /** Points for finishing the quiz of a blog post, once per post (0 = none) */
  quizPoints: number

  /** How many quizzes a customer is rewarded for in one day (0 = none) */
  quizDailyLimit: number

  /** Points for a completed reading streak (0 = no reading reward) */
  streakPoints: number

  /** Reading days that complete a streak */
  streakDays: number

  /** Days a reader may miss in one streak without starting again */
  streakGraceDays: number

  /** XP needed per level (e.g., 1000 XP = 1 level) */
  xpPerLevel: number
}
