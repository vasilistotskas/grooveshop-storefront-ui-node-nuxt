/**
 * A consent sentence a form asks under, split around the privacy-policy
 * link so the label can render it as a link while the text Django stores as
 * proof is the same words, unlinked. The label and the server route that
 * sends the sentence read it from one typed module per sentence
 * (`newsletterConsent.ts`, `checkoutReminderConsent.ts`).
 */
export interface ConsentSentence {
  before: string
  privacy: string
  after: string
}

/** The sentence as plain text — what the visitor read, link and all. */
export function consentSentenceText({ before, privacy, after }: ConsentSentence): string {
  return `${before}${privacy}${after}`
}
