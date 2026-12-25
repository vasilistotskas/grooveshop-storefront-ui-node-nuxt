import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { APP, REPO, readSource, relativeLabel, withoutComments } from '../../helpers/sourceText'

/**
 * A date or a time is written in the shop's time zone: `<ShopTime>` in a
 * template, `useShopDate` in a script, `shopDay` for a calendar day. Written
 * any other way it takes the server's zone in the HTML and the visitor's in
 * the browser: a visitor abroad reads another day, and Vue finds another text
 * than the server's (#863). A number without a language has the same fault:
 * the server's own language writes the one, the browser's the other.
 */
const MINE: Record<string, string> = {
  'app/composables/useShopDate.ts': 'the way itself',
  'app/components/ShopTime.vue': 'the way itself',
  'shared/utils/shopDay.ts': 'the way itself',
  'shared/utils/businessHours.ts': 'reads the clock in the zone the store\'s hours name',
  'app/utils/deliveryDate.ts': 'a day Django worked out, read and written in UTC',
  'app/utils/builderAssistant.ts': 'a day Django worked out, read and written in UTC',
}
/** The editor writes a staff member's own time, says so where they pick one (`Publish.vue`), and runs in the browser alone. */
const EDITOR = /^app\/(?:components\/Builder\/|utils\/builderHistory\.ts$)/

const WRITES_A_DATE = new RegExp([
  String.raw`\bNuxtTime\b`,
  // A zone of its own: `ShopTime` takes none.
  String.raw`\btime-zone=`,
  String.raw`\bIntl\.DateTimeFormat\b(?!Options|Part)`,
  String.raw`\bnew DateFormatter\b`,
  String.raw`\bgetLocalTimeZone\b`,
  String.raw`\.toLocale(?:Date|Time)String\(`,
  String.raw`\.toLocaleString\(\)`,
  // vue-i18n's `d`, by its name on the instance, off `useStoreI18n` or `useI18n`, or as the global.
  String.raw`\$d\(|i18n\.d\(|\{[^}\n]*\bd\b[^}\n]*\} = use(?:Store)?I18n\(`,
  String.raw`\.[gs]et(?:UTC)?(?:FullYear|Month|Date|Day|Hours|Minutes)\(`,
].join('|'))

const writesADate = (source: string) => WRITES_A_DATE.test(withoutComments(source))

const files = [APP, join(REPO, 'shared')].flatMap(root => readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile() && /\.(?:vue|ts)$/.test(entry.name) && !entry.parentPath.includes('openapi'))
  .map(entry => join(entry.parentPath, entry.name)))

describe('a date on the page', () => {
  it('is written in the shop\'s time zone', () => {
    const writers = files.filter(file => writesADate(readSource(file))).map(file => relativeLabel(REPO, file)).filter(file => !EDITOR.test(file))

    expect(writers.sort()).toEqual(Object.keys(MINE).sort())
  })

  it.each([
    '<NuxtTime :datetime="post.publishedAt" />',
    '<ShopTime :datetime="post.publishedAt" time-zone="UTC" />',
    'new Intl.DateTimeFormat(locale.value, { day: \'numeric\' })',
    'end.toLocaleDateString(locale.value)',
    'summary.totalXp.toLocaleString()',
    'const { t, d } = useStoreI18n(\'x\')',
    '$d(new Date(at), \'short\')',
    'new Date().getFullYear()',
  ])('catches %s', (source) => {
    expect(writesADate(source)).toBe(true)
  })

  it.each([
    '<ShopTime :datetime="post.publishedAt" />',
    'formatDate(end, { day: \'numeric\' })',
    'summary.totalXp.toLocaleString(locale)',
    'const options: Intl.DateTimeFormatOptions = {}',
    '// `new Date().getFullYear()` is the visitor\'s year',
  ])('leaves %s alone', (source) => {
    expect(writesADate(source)).toBe(false)
  })
})
