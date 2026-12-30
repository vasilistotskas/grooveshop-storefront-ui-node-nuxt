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
    ['at the pane\'s foot when it is under it, out of sight', { top: 900, height: 100 }, 800 - height - gap],
  ])('stands %s', (_, selected, top) => {
    expect(builderToolbarTop(selected, 800)).toBe(top)
  })

  // What a person adds first to a window stands right under the button that closes it.
  it.each([
    ['under what is selected when the button is above it', { top: 443, height: 30 }, { top: 367, height: 32 }, 473 + gap],
    ['above it still when the button is higher than the toolbar', { top: 443, height: 30 }, { top: 300, height: 32 }, 443 - height - gap],
    ['above it still when the button is under it', { top: 443, height: 30 }, { top: 500, height: 32 }, 443 - height - gap],
    ['under the button in a window as high as the pane', { top: 0, height: 800 }, { top: 16, height: 32 }, 48 + gap],
    ['under the title just pressed of a section higher than the pane', { top: -300, height: 2000 }, { top: 40, height: 24 }, 64 + gap],
  ])('stands %s, never over what is to be pressed', (_, selected, close, top) => {
    expect(builderToolbarTop(selected, 800, [close])).toBe(top)
  })

  // A panel at the foot of the screen: what it holds ends near the pane's own end.
  it.each([
    ['with no room under the element', 800, { top: 752, height: 24 }, [{ top: 680, height: 32 }], 680 - height - gap],
    ['with no room in it either', 720, { top: 690, height: 30 }, [{ top: 680, height: 32 }], 680 - height - gap],
    ['with a window in a window, whose button is above that place', 800, { top: 752, height: 24 }, [{ top: 680, height: 32 }, { top: 580, height: 32 }], 580 - height - gap],
    ['with the buttons of two windows at its top', 300, { top: 0, height: 300 }, [{ top: 16, height: 32 }, { top: 60, height: 32 }], 92 + gap],
    ['right over the button, with the place just pressed too near for a gap', 200, { top: 0, height: 50 }, [{ top: 146, height: 32 }, { top: 37, height: 24 }], 146 - height],
    ['right over the place just pressed, with no room for a gap at the pane\'s edges', 180, { top: 0, height: 180 }, [{ top: 84, height: 24 }], 84 - height],
  ])('stays whole in the pane, off every closing button, %s', (_, room, selected, closes, top) => {
    expect(builderToolbarTop(selected, room, closes)).toBe(top)
  })

  it('is whole in the pane and off the closing buttons wherever these and the element stand', () => {
    const steps = (end: number, by: number) => Array.from({ length: Math.ceil(end / by) }, (_, at) => at * by)
    const wrong = [400, 720].flatMap(room => steps(room, 24).flatMap(close => steps(room, 56).flatMap(other => [-300, ...steps(room + 200, 24)].flatMap(top => [24, 300, 900].flatMap((tall) => {
      const closes = [{ top: close, height: 32 }, { top: other, height: 32 }]
      const at = builderToolbarTop({ top, height: tall }, room, closes)
      return at >= 0 && at + height <= room && closes.every(button => at + height <= button.top || at >= button.top + button.height) ? [] : [{ room, close, other, top, tall, at }]
    })))))
    expect(wrong).toEqual([])
  })

  it('finds a place in a low pane wherever there is one', () => {
    const upTo = (end: number, by = 1) => Array.from({ length: Math.ceil(end / by) }, (_, at) => at * by)
    const wrong = [100, 180, 200, 260].flatMap(room => upTo(room, 7).flatMap(close => upTo(room, 5).flatMap(pressed => [0, 40, room - 30].flatMap((top) => {
      const presses = [{ top: close, height: 32 }, { top: pressed, height: 24 }]
      const free = (at: number) => at >= 0 && at + height <= room && presses.every(place => at + height <= place.top || at >= place.top + place.height)
      const at = builderToolbarTop({ top, height: 50 }, room, presses)
      return free(at) || !upTo(room).some(free) ? [] : [{ room, close, pressed, top, at }]
    }))))
    expect(wrong).toEqual([])
  })
})
