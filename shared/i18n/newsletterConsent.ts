import type { SupportedLocale } from '../../i18n/locales'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../../i18n/locales'

/**
 * The newsletter consent sentence, per locale — its ONE source.
 *
 * Django stores the sentence verbatim as the proof of consent, so the
 * text the server route sends (`server/api/subscriptions/newsletter.post.ts`)
 * must be the text the form label showed
 * (`app/components/PageSection/NewsletterSignup.vue`). Both read it here.
 *
 * Why not a key in `i18n/locales/*`: those files are not read as plain
 * text everywhere. In the Vue bundle `@intlify/unplugin-vue-i18n`
 * compiles an imported locale JSON into message ASTs (observed in this
 * repo's nuxt test environment: `{ type: 0, … }` where the string was),
 * so the server and the client would each depend on a bundler detail to
 * produce "the same" sentence. A typed module is the same string in
 * every bundle, and `Record<SupportedLocale, …>` makes a missing
 * translation a type error rather than a silent fallback.
 *
 * Split around the privacy-policy link so the label can render it as a
 * link while the stored text is the same words, unlinked.
 *
 * A form that names its newsletter (a newsletter band's `topic`) asks for
 * consent to THAT newsletter, by the name Django gives it in the
 * request's language: the label renders the name from the availability
 * answer, and the server route reads the same answer from Django itself,
 * never from the browser. A form that names none asks for the store's
 * newsletter, in the sentence it always had.
 */
export interface NewsletterConsent {
  before: string
  privacy: string
  after: string
}

const NEWSLETTER_CONSENT: Record<SupportedLocale, NewsletterConsent> = {
  el: {
    before:
      'Θέλω να λαμβάνω το ενημερωτικό δελτίο του καταστήματος με νέα '
      + 'προϊόντα και προσφορές. Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  },
  en: {
    before:
      'I want to receive the store\'s newsletter with new products and '
      + 'offers. I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  },
}

const NAMED_NEWSLETTER_CONSENT: Record<SupportedLocale, (name: string) => NewsletterConsent> = {
  el: name => ({
    before:
      `Θέλω να λαμβάνω το ενημερωτικό δελτίο «${name}» του καταστήματος. `
      + 'Μπορώ να διαγραφώ όποτε θέλω. Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  }),
  en: name => ({
    before:
      `I want to receive the store's newsletter “${name}”. `
      + 'I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  }),
}

function isSupportedLocale(locale: string): locale is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale)
}

/**
 * The sentence's parts in `locale` (the default locale's for any other):
 * for the newsletter called `newsletter`, or, without one, for the
 * store's newsletter.
 */
export function newsletterConsent(locale: string, newsletter?: string): NewsletterConsent {
  const served = isSupportedLocale(locale) ? locale : DEFAULT_LOCALE
  return newsletter === undefined ? NEWSLETTER_CONSENT[served] : NAMED_NEWSLETTER_CONSENT[served](newsletter)
}

/** The sentence as plain text — what the visitor read, link and all. */
export function newsletterConsentText(locale: string, newsletter?: string): string {
  const { before, privacy, after } = newsletterConsent(locale, newsletter)
  return `${before}${privacy}${after}`
}
