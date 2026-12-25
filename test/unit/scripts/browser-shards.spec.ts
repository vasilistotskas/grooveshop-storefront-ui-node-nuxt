import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SECONDS, browserShards } from '../../helpers/browserShards'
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

  it('knows the time of specs that are there', () => {
    const names = readdirSync(FOLDER)
    expect(Object.keys(SECONDS).filter(name => !names.includes(`${name}.spec.ts`))).toEqual([])
  })
})
