import { GLOBAL_TEXT_NAMESPACE } from './textCatalogue.ts'

/**
 * Texts a store's admin may not replace; only the platform edits them, in
 * code. The catalogue marks an entry `locked` from this list
 * (`modules/text-catalogue`) and `POST /api/texts/validate` refuses it.
 *
 * `namespace` is the catalogue's: `global` for `i18n/locales/**`, else the
 * component's path under `app/` without `.vue`. Every component pattern
 * also matches the same component in a tenant's `variants/<schema>/` tree,
 * because a copy renders the same obligation.
 */
export interface LockedTextRule {
  namespace: RegExp
  key: RegExp
  reason: string
}

const GLOBAL = new RegExp(`^${GLOBAL_TEXT_NAMESPACE}$`)
/** A component path, in the default tree or in any tenant variant tree. */
const component = (path: string) => new RegExp(`^components/(?:variants/[^/]+/)?${path}$`)
const ANY_KEY = /^/

export const LOCKED_TEXTS: readonly LockedTextRule[] = [
  {
    // YouTube's developer policies require its Terms of Service and Google's
    // Privacy Policy to be shown with a player of theirs.
    namespace: GLOBAL,
    key: /^video_embed\.(?:notice|terms|privacy)$/,
    reason: 'YouTube terms and privacy notice',
  },
  {
    // Who the offer says makes the product and answers for it in the Union,
    // and that what follows are its warnings (Regulation (EU) 2023/988
    // art. 19): rewording one could name the wrong party to the shopper.
    namespace: component('Product/Safety'),
    key: /^(?:title|manufacturer|responsible_person|warnings)$/,
    reason: 'Product safety labels (EU law)',
  },
  {
    // The label beside the struck-through price names the reference the
    // EU Omnibus rule requires: the lowest price of the 30 days BEFORE the
    // reduction began. Rewording it could misstate that to the shopper.
    namespace: component('Product/PriorPrice'),
    key: ANY_KEY,
    reason: 'EU Omnibus prior-price label',
  },
  {
    // The price of one kilogram, litre and so on beside the price (Directive
    // 98/6/EC art. 3; decision 91354/2017 art. 2Δ): another unit's word would
    // state a wrong price.
    namespace: component('Product/PricePerUnit'),
    key: ANY_KEY,
    reason: 'Price per unit (EU law)',
  },
  {
    // What a shopper agrees to when they accept or decline cookies: the
    // banner, the settings dialog and every category description.
    namespace: component('(?:Cookie/[^/]+|Chrome/CookieConsent)'),
    key: ANY_KEY,
    reason: 'Cookie consent texts',
  },
  {
    // The same obligation in the global locale files (`cookies/*.json`).
    namespace: GLOBAL,
    key: /^cookies\./,
    reason: 'Cookie consent texts',
  },
  {
    // Consent to show something about the shopper to everyone who reads the
    // comments: the switch and what it says will be seen (GDPR art. 7).
    namespace: component('Loyalty/ReadingStreak'),
    key: /^badge\.(?:label|note)$/,
    reason: 'Reading badge consent',
  },
  {
    // Consent to notices on the customer's own device: what the account's
    // card and the offer after a purchase say is sent, and the card's switch
    // that accepts it. A reworded one could promise, or allow, something else.
    namespace: component('Account/Notifications/PushSettings'),
    key: /^(?:lead|switch)$/,
    reason: 'Web push consent',
  },
  {
    namespace: component('Checkout/SuccessPushOffer'),
    key: /^lead$/,
    reason: 'Web push consent',
  },
  {
    // The reminder of the legal guarantee and the EU notice it opens
    // (Directive 2011/83 art. 6(1)(l) and 22a; Regulation (EU) 2025/1960,
    // whose notice no one may edit): its line, its title and its text.
    namespace: component('LegalGuarantee/[^/]+'),
    key: ANY_KEY,
    reason: 'Legal guarantee notice (EU law)',
  },
  {
    // Beside what a form of the store's own asks for (GDPR art. 13): the way
    // to its privacy policy, named what it is, and for how long an answer is
    // kept, which is the store's own setting.
    namespace: component('PageSection/Element/Form'),
    key: /^(?:privacy|kept|kept_always|kept_unknown)$/,
    reason: 'Privacy notice of a form (GDPR)',
  },
  {
    // Whether and how reviews come from buyers, material information a
    // shopper must get (Directive 2005/29/EC art. 7(6)); reworded to "all
    // our reviews are from buyers" it would break Annex I point 23b.
    namespace: component('Product/Reviews/Origin'),
    key: /^origin$/,
    reason: 'Review origin statement (EU law)',
  },
  {
    // The badge that sentence names: a reworded one would claim something
    // else, or no longer be the badge the sentence speaks of.
    namespace: component('Product/Reviews/Item'),
    key: /^verified$/,
    reason: 'Review origin statement (EU law)',
  },
  {
    // The box that asks to be told of the store's answer: the email rests on
    // this consent (Law 3471/2006 art. 11(1)), for what it names and no more.
    namespace: component('Product/Review'),
    key: /^notify_on_answer$/,
    reason: 'Consent wording',
  },
  {
    // Titles of the four legal pages (terms, privacy, cookies, returns),
    // as the breadcrumb and the footer name them. The pages' own heading is
    // the store's ContentPage and is edited there.
    namespace: GLOBAL,
    key: /^breadcrumb\.items\.(?:terms-of-use|privacy-policy|cookies-policy|return-policy)\.label$/,
    reason: 'Legal page titles',
  },
  {
    namespace: GLOBAL,
    key: /^footer\.(?:terms_conditions|term_of_use|privacy_policy|cookies_policy)$/,
    reason: 'Legal page titles',
  },
  {
    // The checkout's final button and the total stated beside it
    // (`checkout/*.json`): EU law (Directive 2011/83 art. 8(2), CJEU
    // C-249/21) requires its own words to say the order means paying, and
    // the amount to be shown next to it, so a store may not reword them.
    namespace: GLOBAL,
    key: /^(?:place_order|pay|total_to_pay)$/,
    reason: 'Order button wording (EU law)',
  },
  {
    // The gift card page's own final button: the same rule.
    namespace: component('Storefront/GiftCards'),
    key: /^pay_now$/,
    reason: 'Order button wording (EU law)',
  },
  {
    // The withdrawal function's words (`withdrawal.*`): the entry and the
    // confirm button's labels are the law's (Directive 2011/83 art. 11a),
    // and the sentences beside the pay button of an order or a gift card are
    // the pre-contract information on the period, who pays the return, what
    // a card's buyer gets back and where the function is (art. 6(1)(h) and (i)).
    namespace: GLOBAL,
    key: /^withdrawal\.(?:entry|confirm|period|return_fees_(?:customer|free)|notice(?:_no_accounts)?|gift_card_(?:period|refund|notice))$/,
    reason: 'Withdrawal function wording (EU law)',
  },
  {
    // The withdrawal confirmation's sentences naming the address the
    // acknowledgement of receipt goes to (ν. 2251/1994 art. 3ζα(2)(γ)).
    namespace: component('Withdrawal/Confirm'),
    key: /^acknowledgement(?:_purchase_email)?$/,
    reason: 'Withdrawal function wording (EU law)',
  },
  {
    // The legal pages carry their own copy of the breadcrumb titles.
    namespace: component('Storefront/Legal'),
    key: /^breadcrumb\.items\.(?:terms-of-use|privacy-policy|cookies-policy|return-policy)\.label$/,
    reason: 'Legal page titles',
  },
  {
    // The sentence a shopper accepts by placing an order or buying a gift
    // card (one notice, above either button),
    // ticking a consent box (sign-up, contact form) or continuing with a
    // provider. It is the record of what was agreed, so a store may not
    // reword any part of it: the words, the link's name, or the
    // "Optional." that closes an optional box. The "tick the box" prompts
    // (`consent_required`) are instructions, not consent, and stay open.
    // `test/unit/source-rules/consent-texts-are-locked.spec.ts` fails a
    // box or a legal link whose text is not listed here.
    namespace: component('Checkout/TermsNotice'),
    key: ANY_KEY,
    reason: 'Consent wording',
  },
  {
    // Above that sentence, the legal texts that changed since the shopper
    // read them, which the next click accepts: part of the same record.
    namespace: component('Checkout/LegalTextsChanged'),
    key: ANY_KEY,
    reason: 'Consent wording',
  },
  {
    // How a shopper refuses the marketing email a store may send without
    // asking (Law 3471/2006 art. 11(3)): the law wants it said clearly where
    // the address is collected.
    namespace: component('MarketingOptOut'),
    key: ANY_KEY,
    reason: 'Marketing refusal wording',
  },
  {
    // What a customer refuses when they stop being picked for a newsletter by
    // their purchases (GDPR art. 21(2) and (4)): reworded, it could promise
    // less or more than Django does.
    namespace: component('Account/subscriptions/StoreEmailsList'),
    key: /^by_purchases\./,
    reason: 'Marketing refusal wording',
  },
  {
    // What that choice did, said as it is switched.
    namespace: GLOBAL,
    key: /^email_preferences_notifications\.by_purchases_/,
    reason: 'Marketing refusal wording',
  },
  {
    // Where the store delivers, any limit, and how it takes payment, said
    // before the order (Directive 2011/83 art. 8(3)): a reworded one could
    // drop a limit.
    namespace: component('Checkout/DeliveryAndPayment'),
    key: ANY_KEY,
    reason: 'Delivery limits and pay ways (EU law)',
  },
  {
    // The checkout's offer to add a product: a price tied to the order, beside
    // what the product costs alone, and the line right above them. Reworded as a price reduction ("-50%",
    // "was") it would owe the lowest price of 30 days (Directive 98/6/EC
    // art. 6a; Commission notice 2021/C 526/02).
    namespace: component('Checkout/Offer'),
    key: /^(?:heading|prices)$/,
    reason: 'Tied offer price wording (EU law)',
  },
  {
    namespace: component('Account/Provider/List'),
    key: /^terms\./,
    reason: 'Consent wording',
  },
  {
    // `terms.*` in the default forms; `i_approve` and `terms` in webside's.
    namespace: component('(?:Account/Signup/Form|Account/ProviderSignup)'),
    key: /^(?:i_approve$|terms(?:\.|$))/,
    reason: 'Consent wording',
  },
  {
    namespace: component('(?:Account/Signup/Form|Checkout/ConsentOptIn)'),
    key: /^optional$/,
    reason: 'Consent wording',
  },
  {
    namespace: component('ContactForm'),
    key: /^(?:consent|privacy)$/,
    reason: 'Consent wording',
  },
  {
    // `i18n/locales/validation/*.json`: form messages. Django's error
    // contract names these keys, and a vague rewording hides what to fix.
    namespace: GLOBAL,
    key: /^validation\./,
    reason: 'Form validation messages',
  },
  {
    // `errors.codes.<code>`: the text shown for each machine-readable code
    // Django answers with (`app/utils/apiError.ts`). The code is the
    // contract; its text must keep meaning that code.
    namespace: GLOBAL,
    key: /^errors\.codes\./,
    reason: 'API error code texts',
  },
]

/** Whether the platform alone may change the text `key` of `namespace`. */
export function isLockedText(namespace: string, key: string): boolean {
  return LOCKED_TEXTS.some(rule => rule.namespace.test(namespace) && rule.key.test(key))
}
