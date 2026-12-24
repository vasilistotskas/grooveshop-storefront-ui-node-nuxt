import { describe, expect, it } from 'vitest'
import { emphasisParagraphs, emphasisParts } from '~/utils/emphasis'

describe('emphasisParts', () => {
  it.each([
    ['ένα δύο ένα', 'ένα', [{ text: 'ένα', strong: true }, { text: ' δύο ένα', strong: false }]],
    ['ένα δύο', 'τρία', [{ text: 'ένα δύο', strong: false }]],
    ['ένα δύο', undefined, [{ text: 'ένα δύο', strong: false }]],
    ['ένα', 'ένα', [{ text: 'ένα', strong: true }]],
  ])('splits %j around %j', (text, phrase, parts) => {
    expect(emphasisParts(text, phrase)).toEqual(parts)
  })
})

describe('emphasisParagraphs', () => {
  it('stresses the phrase in the first paragraph that holds it, and drops the empty ones', () => {
    expect(emphasisParagraphs('ένα\n\n \r\n\r\nδύο Κ\n\nτρία Κ\nτέσσερα', 'Κ')).toEqual([
      [{ text: 'ένα', strong: false }],
      [{ text: 'δύο ', strong: false }, { text: 'Κ', strong: true }],
      [{ text: 'τρία Κ\nτέσσερα', strong: false }],
    ])
  })

  it('has none in an empty text', () => {
    expect(emphasisParagraphs('', undefined)).toEqual([])
  })
})
