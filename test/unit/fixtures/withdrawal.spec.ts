import { describe, expect, it } from 'vitest'

import { zOrderWithdrawal, zOrderWithdrawalEligibility } from '~~/shared/openapi/zod.gen'
import { makeWithdrawal, makeWithdrawalEligibility } from '~~/test/fixtures/withdrawal'
import { problems } from '~~/test/unit/fixtures/strictSchema'

describe('the withdrawal fixtures', () => {
  it('builds an eligibility that parses through zOrderWithdrawalEligibility', () => {
    expect(problems(zOrderWithdrawalEligibility, makeWithdrawalEligibility())).toEqual([])
  })

  it('builds a statement that parses through zOrderWithdrawal', () => {
    expect(problems(zOrderWithdrawal, makeWithdrawal())).toEqual([])
  })
})
