/**
 * How CI spreads the browser tests over its runners (`--shard`, the
 * `sequence.sequencer` of vitest.config.mts). Vitest deals files out by a hash
 * of their names, a fair share of the unit and nuxt tests' hundreds of small
 * files. The browser project has two dozen, from five seconds to three
 * minutes, and one runner got twice the time of another. So its files are dealt
 * out by how long they take, the longest first, each to the runner with the
 * least so far.
 *
 * `SECONDS` only decides who draws a file, never whether it is drawn: every file
 * vitest found goes to exactly one shard, one that is not listed counting as
 * an average one. When the shards drift apart, take the new times from the
 * "Browser shard" jobs' logs.
 */
import { basename } from 'node:path'
import type { TestSpecification } from 'vitest/node'
import { BaseSequencer } from 'vitest/node'

/** Seconds of each browser spec on a runner of CI: the mean of four runs on 25 December 2026. */
export const SECONDS: Readonly<Record<string, number>> = {
  'listingPages': 152,
  'infoPages': 123,
  'hangingDjango': 87,
  'accessibility.default': 78,
  'accessibility.webside': 78,
  'accessibility.ekfyseosfyteias': 78,
  'blogPages': 65,
  'farAndNarrow': 60,
  'builderEditor': 51,
  'storeForms': 60,
  'pictureSizes': 39,
  'productPage': 39,
  'windowElements': 43,
  'reviewAnswer': 19,
  'featureCards': 15,
  'listingBack': 14,
  'newPage': 14,
  'failedChunk': 10,
  'buttonActions': 9,
  'failingSection': 9,
  'checkoutOffer': 7,
  'checkoutStreetNumber': 7,
  'ownReviews': 7,
  'pageDescriptions': 7,
  'relatedPosts': 6,
}

const AVERAGE = Object.values(SECONDS).reduce((sum, seconds) => sum + seconds, 0) / Object.keys(SECONDS).length

/** `files` dealt out to `count` shards; the same files give the same shards on every runner. */
export function browserShards(files: readonly string[], count: number): string[][] {
  const secondsOf = (file: string) => SECONDS[basename(file, '.spec.ts')] ?? AVERAGE
  const shards = Array.from({ length: count }, () => ({ seconds: 0, files: [] as string[] }))
  for (const file of files.toSorted((a, b) => secondsOf(b) - secondsOf(a) || (a < b ? -1 : 1))) {
    const least = shards.reduce((least, shard) => shard.seconds < least.seconds ? shard : least)
    least.seconds += secondsOf(file)
    least.files.push(file)
  }
  return shards.map(({ files }) => files)
}

export class BrowserShardSequencer extends BaseSequencer {
  override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
    if (files.some(({ project }) => project.name !== 'browser')) return super.shard(files)
    const { index, count } = this.ctx.config.shard!
    const mine = new Set(browserShards(files.map(({ moduleId }) => moduleId), count)[index - 1])
    return files.filter(({ moduleId }) => mine.has(moduleId))
  }
}
