import { describe, expect, it } from 'vitest'
import {
  zBrandGuide,
  zBrandGuideHistoryEntry,
  zPaginatedBrandGuideHistoryEntryList,
} from '~~/shared/openapi/zod.gen'
import {
  makeBrandGuide,
  makeBrandGuideHistoryEntry,
  makeBrandGuideHistoryList,
  makeEmptyBrandGuide,
} from '~~/test/fixtures/brandGuide'
import { problems } from '~~/test/unit/fixtures/strictSchema'

describe('brand guide fixtures', () => {
  it('makeBrandGuide parses strictly', () => {
    expect(problems(zBrandGuide, makeBrandGuide())).toEqual([])
  })

  it('makeEmptyBrandGuide parses strictly', () => {
    expect(problems(zBrandGuide, makeEmptyBrandGuide())).toEqual([])
  })

  it('makeBrandGuideHistoryEntry and list parse strictly', () => {
    expect(problems(zBrandGuideHistoryEntry, makeBrandGuideHistoryEntry())).toEqual([])
    expect(problems(zPaginatedBrandGuideHistoryEntryList, makeBrandGuideHistoryList())).toEqual([])
  })
})
