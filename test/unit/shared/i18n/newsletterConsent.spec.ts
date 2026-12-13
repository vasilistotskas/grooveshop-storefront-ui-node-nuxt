import { describe, expect, it } from 'vitest'
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from '~~/i18n/locales'
import { newsletterConsent, newsletterConsentText } from '~~/shared/i18n/newsletterConsent'

/**
 * The consent sentence is stored by Django as proof of consent, so the
 * plain text the server sends must be exactly the words the label
 * rendered: `before` + the privacy link's words + `after`. That the
 * label renders these parts is `NewsletterSignup`'s to prove.
 */
describe('newsletterConsent', () => {
  it.each(SUPPORTED_LOCALES)('has a complete sentence in %s', (locale) => {
    const { before, privacy, after } = newsletterConsent(locale)

    // No part may be blank: a missing half stores a consent sentence
    // the shopper never read.
    expect(before.trim()).not.toBe('')
    expect(privacy.trim()).not.toBe('')
    expect(newsletterConsentText(locale)).toBe(`${before}${privacy}${after}`)
  })

  it('differs per locale', () => {
    expect(newsletterConsentText('en')).not.toBe(newsletterConsentText('el'))
  })

  it('stays within what Django accepts (1..500 chars)', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(newsletterConsentText(locale).length).toBeLessThanOrEqual(500)
    }
  })

  it('answers an unknown locale in the default one', () => {
    expect(newsletterConsentText('xx')).toBe(newsletterConsentText(DEFAULT_LOCALE))
  })

  // The proof of consent of every form without a topic (the footers, the
  // signup opt-in, a band left on the store's default): these exact words,
  // as stored before a band could name its newsletter.
  it.each([
    ['el', 'Θέλω να λαμβάνω το ενημερωτικό δελτίο του καταστήματος με νέα προϊόντα και προσφορές. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την Πολιτική Απορρήτου.'],
    ['en', 'I want to receive the store\'s newsletter with new products and offers. I can unsubscribe at any time. Read the Privacy Policy.'],
  ])('keeps the store\'s newsletter sentence word for word in %s', (locale, sentence) => {
    expect(newsletterConsentText(locale)).toBe(sentence)
  })
})

describe('newsletterConsent, for a newsletter a form names', () => {
  it.each([
    ['el', 'Θέλω να λαμβάνω το ενημερωτικό δελτίο «Συνταγές» του καταστήματος. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την Πολιτική Απορρήτου.'],
    ['en', 'I want to receive the store\'s newsletter “Συνταγές”. I can unsubscribe at any time. Read the Privacy Policy.'],
  ])('names it in %s, with the same opt-out and privacy policy', (locale, sentence) => {
    expect(newsletterConsentText(locale, 'Συνταγές')).toBe(sentence)
    expect(newsletterConsent(locale, 'Συνταγές').privacy).toBe(newsletterConsent(locale).privacy)
  })

  it('stays within what Django accepts with the longest name a topic holds (100 characters)', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(newsletterConsentText(locale, 'Ν'.repeat(100)).length).toBeLessThanOrEqual(500)
    }
  })

  it('answers an unknown locale in the default one', () => {
    expect(newsletterConsentText('xx', 'Συνταγές')).toBe(newsletterConsentText(DEFAULT_LOCALE, 'Συνταγές'))
  })
})
