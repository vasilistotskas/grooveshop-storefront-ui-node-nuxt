import { describe, expect, it } from 'vitest'
import { blogCoverPosition } from '~~/shared/utils/blogCoverPosition'

describe('blogCoverPosition', () => {
  it.each([
    ['attention', 'attention'],
    ['entropy', 'entropy'],
    // The media service's spelling.
    ['centre', 'center'],
  ] as const)('is %s for the store\'s %s', (chosen, written) => {
    expect(blogCoverPosition({ blogCoverCropPosition: chosen })).toBe(written)
  })

  it.each([
    ['an answer without the field', {}],
    ['no resolved store', null],
    ['an absent tenant', undefined],
  ])('is Django\'s default for %s', (_case, tenant) => {
    expect(blogCoverPosition(tenant)).toBe('attention')
  })
})
