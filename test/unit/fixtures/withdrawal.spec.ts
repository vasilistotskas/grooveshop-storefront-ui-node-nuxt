import { describe, expect, it } from 'vitest'

import { zGiftCardWithdrawal, zGiftCardWithdrawalOffer, zOrderWithdrawal, zOrderWithdrawalEligibility } from '~~/shared/openapi/zod.gen'
import { makeGiftCardWithdrawal, makeGiftCardWithdrawalOffer, makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { problems } from '~~/test/unit/fixtures/strictSchema'

describe('the withdrawal fixtures', () => {
  it('builds an eligibility that parses through zOrderWithdrawalEligibility', () => {
    expect(problems(zOrderWithdrawalEligibility, makeWithdrawalEligibility())).toEqual([])
  })

  it('builds a statement that parses through zOrderWithdrawal', () => {
    expect(problems(zOrderWithdrawal, makeWithdrawal())).toEqual([])
  })

  it('builds what is open on a gift card purchase that parses through zGiftCardWithdrawalOffer', () => {
    expect(problems(zGiftCardWithdrawalOffer, makeGiftCardWithdrawalOffer())).toEqual([])
  })

  it('builds a gift card statement that parses through zGiftCardWithdrawal', () => {
    expect(problems(zGiftCardWithdrawal, makeGiftCardWithdrawal())).toEqual([])
  })
})
