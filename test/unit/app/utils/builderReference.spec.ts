import { describe, expect, it } from 'vitest'
import { REFERENCE_LEAST_WIDTH, REFERENCE_TILE_OVERLAP, cutReference } from '~/utils/builderReference'
import { BUILDER_REFERENCE_CAPS } from '~~/shared/constants/builderAssistant'

const EDGE = BUILDER_REFERENCE_CAPS.imageEdge
const sizes = (cut: ReturnType<typeof cutReference>[number]) => cut.tiles.map(({ width, height }) => [width, height])

describe('cutting a design into tiles', () => {
  it('sends a picture that fits as it is', () => {
    expect(cutReference([{ width: 1280, height: 900 }])).toEqual([{ shown: 1, tiles: [{ top: 0, rows: 900, width: 1280, height: 900 }] }])
  })

  it('cuts a tall page at its own width, top to bottom, each tile starting a little before the last one ends', () => {
    const [cut] = cutReference([{ width: 1280, height: 4000 }])

    expect(cut!.shown).toBe(1)
    expect(cut!.tiles).toEqual([
      { top: 0, rows: EDGE, width: 1280, height: EDGE },
      { top: EDGE - REFERENCE_TILE_OVERLAP, rows: EDGE, width: 1280, height: EDGE },
      { top: 2 * (EDGE - REFERENCE_TILE_OVERLAP), rows: 4000 - 2 * (EDGE - REFERENCE_TILE_OVERLAP), width: 1280, height: 4000 - 2 * (EDGE - REFERENCE_TILE_OVERLAP) },
    ])
  })

  it('draws a picture wider than a tile at the tile\'s width', () => {
    const [cut] = cutReference([{ width: 3080, height: 2000 }])

    expect(sizes(cut!)).toEqual([[1540, 1000]])
    expect(cut!.tiles[0]!.rows).toBe(2000)
  })

  it('narrows a page a little to send all of it', () => {
    const [cut] = cutReference([{ width: 1440, height: 5000 }])

    expect(cut!.shown).toBe(1)
    expect(cut!.tiles).toHaveLength(3)
    expect(cut!.tiles[0]!.width).toBe(Math.round(1440 * 4492 / 5000))
    expect(cut!.tiles.at(-1)!.top + cut!.tiles.at(-1)!.rows).toBeCloseTo(5000)
  })

  it('never narrows it past what can be read, and says how much is sent instead', () => {
    const [cut] = cutReference([{ width: 1500, height: 9000 }])

    expect(cut!.tiles.map(({ width }) => width)).toEqual([1200, 1200, 1200])
    expect(1200 / 1500).toBe(REFERENCE_LEAST_WIDTH)
    // 4492 of the 7200 rows it is drawn with.
    expect(cut!.shown).toBeCloseTo(4492 / 7200)
  })

  it('gives every picture a tile and the first that needs more the rest', () => {
    const cuts = cutReference([{ width: 1000, height: 1000 }, { width: 1000, height: 9000 }])
    expect(cuts.map(({ tiles }) => tiles.length)).toEqual([1, 2])

    const three = cutReference([{ width: 1000, height: 9000 }, { width: 1000, height: 9000 }, { width: 390, height: 844 }])
    expect(three.map(({ tiles }) => tiles.length)).toEqual([1, 1, 1])
    expect(three.map(({ shown }) => shown < 1)).toEqual([true, true, false])
  })

  it.each([1540, 1541])('gives no tile to the few rows a picture %i tall has past one, which the next picture needs', (height) => {
    const [first, second] = cutReference([{ width: 1280, height }, { width: 1280, height: 3000 }])

    expect([first!.tiles.length, first!.shown]).toEqual([1, 1])
    expect(first!.tiles[0]!.rows).toBeCloseTo(height)
    expect(second).toMatchObject({ shown: 1, tiles: [{ width: 1280 }, { width: 1280 }] })
  })

  // 390 points at three pixels to a point.
  it('draws a long phone page narrower than a desk\'s, never under what its letters need', () => {
    const [phone] = cutReference([{ width: 1170, height: 11950 }])
    expect(phone!.tiles.map(({ width }) => width)).toEqual([640, 640, 640])
    expect(phone!.shown).toBeCloseTo(4492 / 6537)
  })

  it.each([
    [1080, 9000],
    [1290, 11000],
  ])('draws a long %ix%i phone screenshot at the phone width', (width, height) => {
    const [phone] = cutReference([{ width, height }])
    expect(phone!.tiles.map(tile => tile.width)).toEqual([640, 640, 640])
  })

  it.each([
    [1440, 10080, 1152],
    [1440, 11520, 1152],
    [1280, 10240, 1024],
    [1920, 15360, 1232],
  ])('keeps a long %ix%i desktop page at the readable width floor', (width, height, expectedWidth) => {
    const [desk] = cutReference([{ width, height }])
    expect(desk!.tiles.map(tile => tile.width)).toEqual([expectedWidth, expectedWidth, expectedWidth])
    expect(desk!.tiles[0]!.width).toBeGreaterThanOrEqual(Math.round(Math.min(width, EDGE) * REFERENCE_LEAST_WIDTH))
    expect(desk!.shown).toBeLessThan(1)
  })

  it('takes a phone-wide page for a phone\'s the taller it is, from six times its width to eight, and never enlarges one', () => {
    const drawn = (width: number, height: number) => cutReference([{ width, height }])[0]!.tiles[0]!.width

    expect([6600, 7700, 8800, 9900].map(height => drawn(1100, height))).toEqual([880, 760, 640, 640])
    expect(drawn(390, 9000)).toBe(312)
  })

  it('never sends fewer rows of a taller page', () => {
    const rows = Array.from({ length: 200 }, (_, index) => cutReference([{ width: 1170, height: 1000 + index * 100 }])[0]!.shown * (1000 + index * 100))

    expect(rows.every((sent, index) => index === 0 || sent > rows[index - 1]! - 20)).toBe(true)
  })

  // Any size at all: the gateway refuses the whole design for one pixel too many.
  it.each([1, 2, 63, 390, 1170, 1539, 1540, 1541, 2880, 12001])('keeps every tile of a picture %i wide inside the caps, whatever its height', (width) => {
    for (const height of [1, 844, 1539, 1540, 1541, 3015, 3016, 3017, 4492, 4493, 5615, 5616, 20011]) {
      const [cut] = cutReference([{ width, height }])
      expect(cut!.tiles.length).toBeLessThanOrEqual(BUILDER_REFERENCE_CAPS.images)
      for (const tile of cut!.tiles) {
        expect(tile.width).toBeGreaterThanOrEqual(1)
        expect(tile.height).toBeGreaterThanOrEqual(1)
        expect(Math.max(tile.width, tile.height)).toBeLessThanOrEqual(EDGE)
        expect(Number.isInteger(tile.width) && Number.isInteger(tile.height)).toBe(true)
      }
      // The last tile ends where the picture does, to a drawn pixel, or "shown" says it does not.
      const last = cut!.tiles.at(-1)!
      expect(Math.abs(last.top + last.rows - cut!.shown * height)).toBeLessThanOrEqual(Math.max(1, width / EDGE) / REFERENCE_LEAST_WIDTH)
    }
  })
})
