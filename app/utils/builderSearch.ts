/**
 * How the editor's searches find a thing by a word a store owner types, in
 * Greek or in English: the icons (`builderIcons.ts`) and what the library
 * adds (`builderLibrary.ts`).
 */

/**
 * The ending of a Greek word, so «δώρα» and «δώρων» find «δώρο», «μηνύματα» «μήνυμα» and «καφέδες» «καφές». Here and below
 * only where at least three letters stay to tell the word by.
 */
const GREEK_ENDING = /(?<=^.{3,})(?:(?<=μ)ατ(?:α|εσ|οσ|ων)|(?:α|ε|ου)δ(?:εσ|ων)|[αεηιουω]+[σν]?)$/
/** A word such as «προϊόν», whose other forms add a τ («προϊόντα»): brought to what is left of those. */
const GREEK_NEUTER_ON = /(?<=^.{3,})ον$/
/** The ending of an English plural: `boxes`, then `carts`. */
const ENGLISH_PLURAL = /(?<=^.{3,})(?:(?<=x|z|ch|sh|ss)es|(?<=[^s])s)$/
/** What `cherry` and `cherries`, `cookie` and `cookies` differ in once the plural is off. */
const ENGLISH_Y = /(?<=^.{3,})(?:(?<=[^aeiou])y|ie)$/

/** A folded word (`foldText`) as the search compares it: without the ending its number and case give it. */
const builderSearchTerm = (word: string): string => word.replaceAll('ς', 'σ')
  .replace(GREEK_NEUTER_ON, 'οντ').replace(GREEK_ENDING, '').replace(ENGLISH_PLURAL, '').replace(ENGLISH_Y, 'i')

/** The words of `text`, as the search compares them. Folded before it is split: an accent written as a mark of its own would end the word. */
export const builderSearchTerms = (text: string): string[] => foldText(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(builderSearchTerm)

/** How many of the words `wanted` are none of `terms` as a whole word. */
export const builderTermsMissing = (terms: readonly string[], wanted: readonly string[]): number => wanted.filter(word => !terms.includes(word)).length

/**
 * The choices every word of `query` finds, at the start of one of their
 * terms, the lowest `rankOf` first (its first number, then the next). All of
 * them, in their own order, for an empty query.
 */
export function searchByBuilderTerms<T extends { terms: readonly string[] }>(choices: readonly T[], query: string, rankOf: (choice: T, wanted: readonly string[]) => readonly number[]): readonly T[] {
  const wanted = builderSearchTerms(query)
  if (wanted.length === 0) return choices
  return choices
    .filter(({ terms }) => wanted.every(word => terms.some(term => term.startsWith(word))))
    .map(choice => ({ choice, rank: rankOf(choice, wanted) }))
    .sort((a, b) => a.rank.map((value, at) => value - b.rank[at]!).find(difference => difference !== 0) ?? 0)
    .map(({ choice }) => choice)
}
