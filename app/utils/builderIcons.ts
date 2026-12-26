/** An icon as the picker offers it. */
export interface BuilderIconChoice {
  /** The name a setting stores, `i-<set>-<name>`. */
  icon: string
  /** What is inside its `<svg>`; none for an icon the app holds itself, which `UIcon` draws. */
  body?: string
  /** What it is found by, as `iconTerm` writes it. */
  terms: readonly string[]
  /** One of those shown first. */
  usual: boolean
  /** The names it had before, which a stored setting may still hold. */
  older: readonly string[]
}

/**
 * The ending of a Greek word, so «δώρα» and «δώρων» find «δώρο», «μηνύματα» «μήνυμα» and «καφέδες» «καφές». Here and below
 * only where at least three letters stay to tell the word by.
 */
const GREEK_ENDING = /(?<=^.{3,})(?:(?<=μ)ατ(?:α|εσ|οσ|ων)|(?:α|ε|ου)δ(?:εσ|ων)|[αεηιουω]+[σν]?)$/
/** The ending of an English plural: `boxes`, then `carts`. */
const ENGLISH_PLURAL = /(?<=^.{3,})(?:(?<=x|z|ch|sh|ss)es|(?<=[^s])s)$/
/** What `cherry` and `cherries`, `cookie` and `cookies` differ in once the plural is off. */
const ENGLISH_Y = /(?<=^.{3,})(?:(?<=[^aeiou])y|ie)$/

/** A word as the search compares it: without case, accents or the ending its number and case give it. */
export const iconTerm = (word: string): string => foldText(word).replaceAll('ς', 'σ')
  .replace(GREEK_ENDING, '').replace(ENGLISH_PLURAL, '').replace(ENGLISH_Y, 'i')

const termsOf = (text: string): string[] => text.split(/[\s-]+/).filter(Boolean).map(iconTerm)

/** Whether the name `part` stands in `name` as whole words: `cart` in `shopping-cart`, not in `carton`. */
const holdsWords = (name: string, part: string) => `-${name}-`.includes(`-${part}-`)

/**
 * The icons of the page builder, the usual first (`usual`, in that order, then
 * `BUILDER_ICONS`) and then the whole set, each
 * with the words it is found by: its English name and the names it had before,
 * the names the editor gives it (`namesOf`), and the Greek of the words in its
 * name (`el.json`, written by hand; a word with no good Greek has none, and its
 * icon is found in English).
 *
 * Loaded when the picker opens, and only then: the set is half a megabyte.
 */
export async function loadBuilderIcons(usual: readonly string[], namesOf: (icon: string) => readonly string[]): Promise<BuilderIconChoice[]> {
  const [{ icons: set }, { default: greek }] = await Promise.all([import('@iconify-json/lucide'), import('~/builder/icons/el.json')])
  const olderNames = new Map<string, string[]>()
  for (const [older, { parent }] of Object.entries(set.aliases ?? {})) olderNames.set(parent, [...olderNames.get(parent) ?? [], older])
  // By their first word, so each name is held against the few that can be in it.
  const byWord = new Map<string, [string, string][]>()
  for (const entry of Object.entries(greek)) {
    const [word] = entry[0].split('-') as [string]
    byWord.set(word, [...byWord.get(word) ?? [], entry])
  }
  const first = new Set([...usual, ...BUILDER_ICONS])

  const choice = (icon: string): BuilderIconChoice => {
    const own = icon.startsWith(`i-${BUILDER_ICON_SET}-`)
    const name = icon.replace(/^i-(?:fa6-solid|heroicons|lucide)-/, '')
    const older = own ? olderNames.get(name) ?? [] : []
    const names = [name, ...older]
    const inGreek = names.flatMap(each => each.split('-').flatMap(word => byWord.get(word) ?? []).filter(([part]) => holdsWords(each, part)).map(([, words]) => words))
    return {
      icon,
      ...(own && { body: set.icons[name]!.body }),
      terms: [...new Set([...names, ...inGreek, ...namesOf(icon)].flatMap(termsOf))],
      usual: first.has(icon),
      older: older.map(each => `i-${BUILDER_ICON_SET}-${each}`),
    }
  }
  const rest = Object.entries(set.icons)
    // A retired icon still draws where it was chosen; it is not offered again.
    .flatMap(([name, { hidden }]) => hidden || first.has(`i-${BUILDER_ICON_SET}-${name}`) ? [] : [`i-${BUILDER_ICON_SET}-${name}`])
  return [...first, ...rest].map(choice)
}

/**
 * The icons every word of `query` finds: at the start of one of their terms, a
 * whole one before a part, then the usual ones, then the plainest name. All of
 * them, in their own order, for an empty query.
 */
export function searchBuilderIcons(choices: readonly BuilderIconChoice[], query: string): readonly BuilderIconChoice[] {
  const wanted = termsOf(query)
  if (wanted.length === 0) return choices
  return choices
    .flatMap((choice) => {
      if (!wanted.every(word => choice.terms.some(term => term.startsWith(word)))) return []
      const partly = wanted.filter(word => !choice.terms.includes(word)).length
      return [{ choice, rank: [partly, choice.usual ? 0 : 1, choice.icon.split('-').length] as const }]
    })
    .sort((a, b) => a.rank[0] - b.rank[0] || a.rank[1] - b.rank[1] || a.rank[2] - b.rank[2])
    .map(({ choice }) => choice)
}
