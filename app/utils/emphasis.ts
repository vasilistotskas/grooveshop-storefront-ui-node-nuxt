/** A run of a text, and whether it is the phrase to stress. */
export interface EmphasisPart {
  text: string
  strong: boolean
}

/**
 * `text` split around the first occurrence of `phrase`, so a section wraps the
 * phrase in a real element instead of interpolating HTML. Only the first one:
 * a merchant naming a phrase means the one they wrote.
 */
export function emphasisParts(text: string, phrase: string | undefined): EmphasisPart[] {
  const at = phrase ? text.indexOf(phrase) : -1
  if (!phrase || at === -1) return [{ text, strong: false }]
  return [
    { text: text.slice(0, at), strong: false },
    { text: phrase, strong: true },
    { text: text.slice(at + phrase.length), strong: false },
  ].filter(part => part.text.length > 0)
}

/** `text` as its paragraphs (blank lines part them), the phrase stressed in the first that holds it. */
export function emphasisParagraphs(text: string, phrase: string | undefined): EmphasisPart[][] {
  const paragraphs = text.split(/\r?\n\s*\r?\n/).map(paragraph => paragraph.trim()).filter(Boolean)
  const holder = phrase ? paragraphs.findIndex(paragraph => paragraph.includes(phrase)) : -1
  return paragraphs.map((paragraph, index) => emphasisParts(paragraph, index === holder ? phrase : undefined))
}
