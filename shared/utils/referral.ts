/** What the store pays for an invitation: points for each side (the friend's always above 0), and how many friends one shopper is paid for. */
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
 * `current_terms`), or `null` while referral rewards are off: the loyalty
 * programme is off, the invited friend earns nothing, or an amount is
 * negative. The friend's points decide because the code of a link is kept
 * before the visitor chose any cookies, which is allowed for a reward the
 * visitor asked for, not for one only the referrer would get. A referrer
 * allowed no friends is paid nothing (`_limit_reached`).
 */
export function referralTerms(values: ReferralSettings | null | undefined, loyaltyOn: boolean): ReferralTerms | null {
  if (!loyaltyOn || !values) return null
  const referrer = values.loyaltyReferralReferrerPoints
  const friendPoints = values.loyaltyReferralFriendPoints
  if (referrer < 0 || friendPoints <= 0) return null
  const maxFriends = values.loyaltyReferralMaxFriends
  const referrerPoints = maxFriends > 0 ? referrer : 0
  return { referrerPoints, friendPoints, maxFriends }
}
