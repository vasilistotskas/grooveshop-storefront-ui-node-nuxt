import type { SupportedLocale } from '../../i18n/locales'
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../../i18n/locales'
import { type ConsentSentence, consentSentenceText } from './consentSentence'

/**
 * The sentence a guest ticks at the checkout to be reminded of the cart,
 * per locale — its ONE source: the label (`Checkout/ReminderOptIn.vue`)
 * and the route that sends it to Django as the proof of consent
 * (`server/api/cart/checkout-reminder.post.ts`) both read it here.
 *
 * It asks for the reminders alone. The newsletter's sentence covers news
 * and offers, not a message about an abandoned cart, so the reminders have
 * a box of their own. It is in no store's text editor: it is the store's
 * legal promise.
 */
const CHECKOUT_REMINDER_CONSENT: Record<SupportedLocale, ConsentSentence> = {
  el: {
    before:
      'Θέλω το κατάστημα να μου στέλνει email υπενθύμισης για το καλάθι μου '
      + 'αν δεν ολοκληρώσω την παραγγελία. Μπορώ να διαγραφώ όποτε θέλω. '
      + 'Διάβασε την ',
    privacy: 'Πολιτική Απορρήτου',
    after: '.',
  },
  en: {
    before:
      'I want the store to email me reminders about my cart if I do not '
      + 'complete my order. I can unsubscribe at any time. Read the ',
    privacy: 'Privacy Policy',
    after: '.',
  },
}

function isSupportedLocale(locale: string): locale is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(locale)
}

/** The sentence's parts in `locale` (the default locale's for any other). */
export function checkoutReminderConsent(locale: string): ConsentSentence {
  return CHECKOUT_REMINDER_CONSENT[isSupportedLocale(locale) ? locale : DEFAULT_LOCALE]
}

/** The sentence as plain text — what the guest read, link and all. */
export function checkoutReminderConsentText(locale: string): string {
  return consentSentenceText(checkoutReminderConsent(locale))
}
