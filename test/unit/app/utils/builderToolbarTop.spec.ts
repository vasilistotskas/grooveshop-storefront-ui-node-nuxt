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

  // What a person adds first to a window stands right under the button that closes it.
  it.each([
    ['under what is selected when the button is above it', { top: 443, height: 30 }, { top: 367, height: 32 }, 473 + gap],
    ['above it still when the button is higher than the toolbar', { top: 443, height: 30 }, { top: 300, height: 32 }, 443 - height - gap],
    ['above it still when the button is under it', { top: 443, height: 30 }, { top: 500, height: 32 }, 443 - height - gap],
    ['under the button in a window as high as the pane', { top: 0, height: 800 }, { top: 16, height: 32 }, 48 + gap],
  ])('stands %s, never over the button that closes a window', (_, selected, close, top) => {
    expect(builderToolbarTop(selected, 800, [close])).toBe(top)
  })
})
