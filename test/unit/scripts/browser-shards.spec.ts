import { readFileSync, readdirSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { TestSpecification, Vitest } from 'vitest/node'
import { DESIGNS } from '../../browser/store'
import { BrowserShardSequencer, SECONDS, browserShards } from '../../helpers/browserShards'
import { REPO } from '../../helpers/sourceText'

/**
 * CI runs the browser tests in shards (`browser-shard`, ci.yml). A file dealt
 * to no shard would be a test nobody runs, with every job green.
 */
const FOLDER = resolve(REPO, 'test/browser')
const specs = readdirSync(FOLDER).filter(name => name.endsWith('.spec.ts')).map(name => resolve(FOLDER, name))

describe('browserShards', () => {
  it.each([1, 2, 3, 5, 8, specs.length])('deals every spec of the folder to exactly one of %i shards', (count) => {
    const shards = browserShards(specs, count)

    expect(shards).toHaveLength(count)
    expect(shards.flat().toSorted()).toEqual(specs.toSorted())
    expect(shards.filter(files => files.length === 0)).toEqual([])
  })

  it('deals the same way whatever order the files are found in: each runner asks on its own', () => {
    expect(browserShards(specs.toReversed(), 5)).toEqual(browserShards(specs, 5))
  })

  it('puts the long ones on runners of their own, and one it does not know among them', () => {
    const [longest, second, third] = Object.keys(SECONDS)
    const files = [third!, 'newcomer', longest!, second!].map(name => `/test/browser/${name}.spec.ts`)

    expect(browserShards(files, 4).every(shard => shard.length === 1)).toBe(true)
    expect(browserShards(files, 3).flat().toSorted()).toEqual(files.toSorted())
  })

  it('knows the time of every spec that is there, and of no other: give a new one the seconds its run took', () => {
    expect(Object.keys(SECONDS).toSorted()).toEqual(specs.map(spec => basename(spec, '.spec.ts')).toSorted())
  })
})

describe('BrowserShardSequencer', () => {
  /** What the runner of shard `index` of `count` is given of `files`, by path. */
  async function given(files: readonly string[], project: string, index: number, count: number): Promise<string[]> {
    const vitest = { config: { root: REPO, shard: { index, count } } } as unknown as Vitest
    const specifications = files.map(moduleId => ({ moduleId, project: { name: project } }) as unknown as TestSpecification)
    return (await new BrowserShardSequencer(vitest).shard(specifications)).map(({ moduleId }) => moduleId)
  }
  const everyShard = (project: string, count: number) =>
    Promise.all(Array.from({ length: count }, (_, position) => given(specs, project, position + 1, count)))

  it.each([1, 6])('gives runner n the nth of %i shards, and all of them every spec once', async (count) => {
    const shards = await everyShard('browser', count)

    expect(shards.map(files => files.toSorted())).toEqual(browserShards(specs, count).map(files => files.toSorted()))
    expect(shards.flat().toSorted()).toEqual(specs.toSorted())
  })

  it('leaves the files of the other projects to vitest\'s own rule: as many on each runner', async () => {
    const shards = await everyShard('unit', 6)

    expect(shards.flat().toSorted()).toEqual(specs.toSorted())
    const sizes = shards.map(({ length }) => length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
  })
})

// A file per design, because a file cannot be split between runners: a design
// without one would never be checked, with every job green.
describe('the accessibility check', () => {
  it('has a spec file for every design, which checks that design', () => {
    const files = readdirSync(FOLDER).filter(name => /^accessibility\..*\.spec\.ts$/.test(name))

    expect(files.toSorted()).toEqual(DESIGNS.map(design => `accessibility.${design}.spec.ts`).toSorted())
    for (const design of DESIGNS) {
      expect(readFileSync(resolve(FOLDER, `accessibility.${design}.spec.ts`), 'utf8'))
        .toBe(`import { describeAccessibility } from './accessibility'\n\ndescribeAccessibility('${design}')\n`)
    }
  })
})
