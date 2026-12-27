import { describe, expect, it } from 'vitest'
import { windowsWithContent } from '~~/shared/builder/windowContent'

/** What each window holds: words of its own, or buttons to others. */
type Page = Record<string, (string | true)[]>
/** The windows with something to show, and how often each was looked at. */
function decide(page: Page) {
  const looks: Record<string, number> = {}
  const found = windowsWithContent(Object.keys(page), (window, opens) => {
    looks[window] = (looks[window] ?? 0) + 1
    return page[window]!.some(held => held === true || opens(held))
  })
  return { found: [...found].toSorted(), looks }
}
const CHAIN = 24
/** Each window with two buttons to the next, the last with what is given. */
const chain = (last: Page[string]): Page => Object.fromEntries(Array.from({ length: CHAIN }, (_, at) => [`w${at}`, at === CHAIN - 1 ? last : [`w${at + 1}`, `w${at + 1}`]]))

describe('windowsWithContent', () => {
  it.each<[string, Page, string[]]>([
    ['one with words, and one whose button leads there', { a: ['b'], b: [true] }, ['a', 'b']],
    ['none of an empty one and the one that leads to it', { a: ['b'], b: [] }, []],
    ['none of a circle', { a: ['b'], b: ['c'], c: ['a'] }, []],
    ['all of a circle one of which leads out of it', { a: ['b'], b: ['c'], c: ['a', 'd'], d: [true] }, ['a', 'b', 'c', 'd']],
    ['the way out of a circle, whichever is asked first', { d: [true], c: ['a', 'd'], b: ['c'], a: ['b'] }, ['a', 'b', 'c', 'd']],
    ['none that leads to itself, or to no window', { a: ['a'], b: ['gone'] }, []],
  ])('finds %s', (_, page, found) => {
    expect(decide(page).found).toEqual(found)
  })

  it('looks at each window of a long chain once while nothing is at its end, and once more when something is', () => {
    const empty = decide(chain([]))
    expect(empty.found).toEqual([])
    expect(new Set(Object.values(empty.looks))).toEqual(new Set([1]))

    const { found, looks } = decide(chain([true]))
    expect(found).toHaveLength(CHAIN)
    expect(Object.values(looks).reduce((sum, count) => sum + count)).toBe(2 * CHAIN - 1)
  })

  it('looks again at a window that needs two others', () => {
    const page: Record<string, string[]> = { both: ['a', 'b'], a: ['words'], b: ['a'] }
    expect([...windowsWithContent(Object.keys(page), (window, opens) => page[window]!.every(held => held === 'words' || opens(held)))].toSorted()).toEqual(['a', 'b', 'both'])
  })
})
