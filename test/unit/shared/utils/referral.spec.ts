import { describe, expect, it } from 'vitest'
import { referralTerms } from '~~/shared/utils/referral'
import { makePublicValues } from '~~/test/fixtures/publicValues'

const paying = (referrer: number, friend: number, max = 20) => makePublicValues({
  loyaltyReferralReferrerPoints: referrer,
  loyaltyReferralFriendPoints: friend,
  loyaltyReferralMaxFriends: max,
})

describe('referralTerms', () => {
  it('states what each side gets', () => {
    expect(referralTerms(paying(100, 50, 5), true)).toEqual({ referrerPoints: 100, friendPoints: 50, maxFriends: 5 })
  })

  it.each([
    ['the loyalty programme is off', paying(100, 50), false],
    ['the settings could not be read', null, true],
    ['neither side is paid', paying(0, 0), true],
    ['only the referrer would be paid', paying(100, 0), true],
    ['the friend\'s amount is negative', paying(100, -1), true],
    ['the referrer\'s amount is negative', paying(-1, 50), true],
  ])('is nothing when %s', (_when, values, loyaltyOn) => {
    expect(referralTerms(values, loyaltyOn)).toBeNull()
  })

  it('pays the friend alone when the referrer may be paid for no friend', () => {
    expect(referralTerms(paying(100, 50, 0), true)).toEqual({ referrerPoints: 0, friendPoints: 50, maxFriends: 0 })
  })
})
