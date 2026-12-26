import { describe, expect, it } from 'vitest'
import { builderToolbarTop } from '~/utils/builderToolbarTop'
import { BUILDER_CANVAS_TOOLBAR } from '~~/shared/constants/builderEditor'

const { height, gap } = BUILDER_CANVAS_TOOLBAR

describe('builderToolbarTop', () => {
  it.each([
    ['above what is selected, with room there', { top: 200, height: 100 }, 200 - height - gap],
    ['under it with no room above', { top: 20, height: 100 }, 120 + gap],
    ['inside its top with room for neither', { top: 20, height: 790 }, 20 + gap],
    ['at the pane\'s top when its own is out of sight', { top: -300, height: 2000 }, gap],
  ])('stands %s', (_, selected, top) => {
    expect(builderToolbarTop(selected, 800)).toBe(top)
  })
})
