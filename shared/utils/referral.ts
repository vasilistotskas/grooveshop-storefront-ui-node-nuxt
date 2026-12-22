/** What the store pays for an invitation: points for each side, and how many friends one shopper is paid for. */
export interface ReferralTerms {
  referrerPoints: number
  friendPoints: number
  maxFriends: number
}

type ReferralSettings = Pick<
  PublicValues,
  'loyaltyReferralReferrerPoints' | 'loyaltyReferralFriendPoints' | 'loyaltyReferralMaxFriends'
>

/**
 * The store's referral terms, by Django's own rule (`loyalty.referrals`
 * `current_terms`), or `null` while it pays nothing: the loyalty programme
 * is off, an amount is negative, or neither side gets points. A referrer
 * allowed no friends is paid nothing (`_limit_reached`).
 */
export function referralTerms(values: ReferralSettings | null | undefined, loyaltyOn: boolean): ReferralTerms | null {
  if (!loyaltyOn || !values) return null
  const referrer = values.loyaltyReferralReferrerPoints
  const friendPoints = values.loyaltyReferralFriendPoints
  if (referrer < 0 || friendPoints < 0) return null
  const maxFriends = values.loyaltyReferralMaxFriends
  const referrerPoints = maxFriends > 0 ? referrer : 0
  if (!referrerPoints && !friendPoints) return null
  return { referrerPoints, friendPoints, maxFriends }
}
