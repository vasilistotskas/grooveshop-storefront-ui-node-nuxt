/**
 * How CI spreads the browser tests over its runners (`--shard`, the
 * `sequence.sequencer` of vitest.config.mts). Vitest deals files out by a hash
 * of their names, a fair share of the unit and nuxt tests' hundreds of small
 * files. The browser project has some fifty, from three seconds to nearly three
 * minutes, and one runner got twice the time of another. So its files are dealt
 * out by how long they take, the longest first, each to the runner with the
 * least so far.
 *
 * `SECONDS` only decides who draws a file, never whether it is drawn: every file
 * vitest found goes to exactly one shard, one that is not listed counting as an
 * average one until its test asks for its time
 * (test/unit/scripts/browser-shards.spec.ts: half of them had none on
 * 27 December 2026, and one runner took nine and a half minutes, others six).
 * When the shards drift apart, take the new times from the "Browser shard"
 * jobs' logs.
 */
import { basename } from 'node:path'
import type { TestSpecification } from 'vitest/node'
import { BaseSequencer } from 'vitest/node'

/** Seconds of each browser spec on a runner of CI: the mean of four runs on 27 December 2026. */
export const SECONDS: Readonly<Record<string, number>> = {
  'listingPages': 156,
  'infoPages': 135,
  'accountPages': 133,
  'accessibility.webside': 113,
  'checkoutOrder': 110,
  'accessibility.default': 108,
  'accessibility.ekfyseosfyteias': 101,
  'hangingDjango': 95,
  'builderEditor': 85,
  'dataElements': 84,
  'signInPages': 81,
  'cartPage': 79,
  'farAndNarrow': 71,
  'storeForms': 70,
  'privatePreview': 69,
  'blogPages': 67,
  'lateAnswers': 64,
  'listElements': 60,
  'builderTopBar': 58,
  'windowElements': 56,
  'pictureSizes': 49,
  'typedOver': 49,
  'productPage': 46,
  'formPress': 43,
  'freeSection': 42,
  'checkoutPages': 42,
  'typedText': 40,
  'pageLayouts': 39,
  'deliveryLine': 36,
  'storeParts': 35,
  'header': 35,
  'goneLinks': 34,
  'formPages': 34,
  'checkoutPayment': 32,
  'typedOverEverywhere': 30,
  'pageTrail': 28,
  'designPlan': 30,
  'earlyPress': 28,
  'footer': 27,
  'sharePreview': 26,
  'pricePerUnit': 24,
  'reviewAnswer': 22,
  'freeSectionPage': 20,
  'newPage': 18,
  'featureCards': 17,
  'buttonActions': 16,
  'sectionButtons': 16,
  'cartNotice': 14,
  'richTextTables': 13,
  'listingBack': 12,
  'checkoutStreetNumber': 12,
  'icons': 12,
  'failedChunk': 12,
  'library': 12,
  'failingSection': 10,
  'offerEnds': 9,
  'signupCounted': 9,
  'codePages': 9,
  'hiddenLabelAlignment': 9,
  'ownReviews': 7,
  'checkoutOffer': 7,
  'firstStops': 7,
  'renamedSession': 7,
  'relatedPosts': 6,
  'bandRules': 6,
  'webPush': 6,
  'languageSwitch': 5,
  'pageDescriptions': 3,
  'ssrCaches': 3,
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
