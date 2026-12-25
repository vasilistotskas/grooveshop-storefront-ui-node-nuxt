import { describe, expect, it } from 'vitest'
import { blogQuizItems } from '~~/app/utils/blogQuiz'
import { makeBlogQuizQuestion } from '~~/test/fixtures/blog'

const EL = { question: 'Τι;', option1: 'α', option2: 'β', option3: '', option4: '', explanation: 'Γιατί' }
const EN = { question: 'What?', option1: 'a', option2: 'b', option3: 'c', option4: '', explanation: '' }

describe('blogQuizItems', () => {
  it('draws a question in the page\'s language, with only the options it has', () => {
    const quiz = [makeBlogQuizQuestion({ id: 5, correctOption: 2, translations: { el: EL, en: EN } })]

    expect(blogQuizItems(quiz, 'en', 'el')).toEqual([
      { id: 5, lang: 'en', question: 'What?', options: ['a', 'b', 'c'], correct: 1, explanation: '' },
    ])
  })

  it.each([
    ['in the store\'s language', 'en', 'el', { el: EL }],
    ['in the one it has, when neither is written', 'en', 'en', { el: EL }],
    ['in the store\'s language when the page\'s is empty', 'en', 'el', { el: EL, en: { question: '', option1: '', option2: '' } }],
  ])('shows a question the page\'s language lacks whole, %s', (_case, locale, defaultLocale, translations) => {
    expect(blogQuizItems([makeBlogQuizQuestion({ id: 5, translations })], locale, defaultLocale)).toEqual([
      { id: 5, lang: 'el', question: 'Τι;', options: ['α', 'β'], correct: 1, explanation: 'Γιατί' },
    ])
  })

  it.each([
    ['with one option', 1, { ...EL, option2: '' }],
    ['whose right answer is not among its options', 3, EL],
    ['with a gap before the right answer', 3, { ...EL, option2: '', option3: 'γ' }],
    ['with no text', 1, { ...EL, question: ' ' }],
  ] as const)('leaves out a question %s', (_case, correctOption, el) => {
    expect(blogQuizItems([makeBlogQuizQuestion({ correctOption, translations: { el } })], 'el', 'el')).toEqual([])
  })
})
