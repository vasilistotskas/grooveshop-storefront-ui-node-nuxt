/** One question of a post's quiz, as the page draws it: in one language, with only the options it has. */
export interface BlogQuizItem {
  id: number
  /** The language it is written in, which may not be the page's. */
  lang: string
  question: string
  options: string[]
  /** The right option's place in `options`. */
  correct: number
  /** Why it is right; empty when the store wrote nothing. */
  explanation: string
}

/**
 * A post's quiz in the reader's language. A question that is not written in it
 * is shown in the store's language, else in any it has, as every other text of
 * the store is (`resolveTranslated`): the quiz is one for every reader, and
 * the points are for finishing all of it, so leaving a question out would make
 * the same quiz shorter in one language. Its `lang` says which it is.
 *
 * The question, its options and its explanation come from ONE language, never
 * a mix. A question that cannot be answered (fewer than two options, or a right
 * answer that is not among them) is left out.
 */
export function blogQuizItems(quiz: readonly BlogQuizQuestion[], locale: string, defaultLocale: string): BlogQuizItem[] {
  return quiz.flatMap(({ id, correctOption, translations }) => {
    const found = resolveTranslated({ translations }, 'question', locale, [defaultLocale])
    const row = found && translations[found.locale as keyof typeof translations]
    if (!row) return []

    const slots = [row.option1, row.option2, row.option3, row.option4]
    const end = slots.findIndex(option => !option?.trim())
    const options = slots.slice(0, end === -1 ? slots.length : end).map(option => option!.trim())
    if (options.length < 2 || correctOption > options.length) return []

    return [{
      id,
      lang: found.locale,
      question: found.value,
      options,
      correct: correctOption - 1,
      explanation: row.explanation?.trim() ?? '',
    }]
  })
}
