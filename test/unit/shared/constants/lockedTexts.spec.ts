import { describe, expect, it } from 'vitest'
import { isLockedText } from '~~/shared/constants/lockedTexts'

describe('isLockedText', () => {
  it.each([
    ['the line under a YouTube player', 'global', 'video_embed.notice'],
    ['its link to YouTube\'s terms', 'global', 'video_embed.terms'],
    ['its link to Google\'s privacy policy', 'global', 'video_embed.privacy'],
    ['the safety section\'s title', 'components/Product/Safety', 'title'],
    ['the manufacturer\'s label', 'components/Product/Safety', 'manufacturer'],
    ['the label of the responsible person in the Union', 'components/Product/Safety', 'responsible_person'],
    ['the label of the warnings', 'components/Product/Safety', 'warnings'],
    ['the Omnibus prior-price label', 'components/Product/PriorPrice', 'label'],
    ['the Omnibus label of a tenant tree', 'components/variants/webside/Product/PriorPrice', 'label'],
    ['a cookie dialog text', 'components/Cookie/Modal', 'banner.title'],
    ['the cookie banner text', 'components/Chrome/CookieConsent', 'accept_all'],
    ['a global cookie text', 'global', 'cookies.necessary.name'],
    ['a legal page title in the breadcrumb', 'global', 'breadcrumb.items.privacy-policy.label'],
    ['a legal page title in the footer', 'global', 'footer.term_of_use'],
    ['the legal pages\' own copy of a title', 'components/Storefront/Legal', 'breadcrumb.items.return-policy.label'],
    ['a validation message', 'global', 'validation.required'],
    ['an error code text', 'global', 'errors.codes.must_have_purchased'],
    ['the order button', 'global', 'place_order'],
    ['the online order button', 'global', 'pay'],
    ['the withdrawal entry label', 'global', 'withdrawal.entry'],
    ['the withdrawal confirm label', 'global', 'withdrawal.confirm'],
    ['the withdrawal period sentence', 'global', 'withdrawal.period'],
    ['the sentence on who pays the return of a customer-paid store', 'global', 'withdrawal.return_fees_customer'],
    ['the sentence on who pays the return of a free-return store', 'global', 'withdrawal.return_fees_free'],
    ['the withdrawal confirmation\'s acknowledgement address', 'components/Withdrawal/Confirm', 'acknowledgement'],
    ['the total stated beside the order button', 'global', 'total_to_pay'],
    ['the pre-contract sentence on the withdrawal function', 'global', 'withdrawal.notice'],
    ['the order terms notice', 'components/Checkout/TermsNotice', 'before'],
    ['the order terms notice in the webside tree', 'components/variants/webside/Checkout/TermsNotice', 'privacy'],
    ['the legal texts changed above the order terms notice', 'components/Checkout/LegalTextsChanged', 'changed'],
    ['the refusal of marketing email', 'components/MarketingOptOut', 'refuse'],
    ['where the store delivers, before an order', 'components/Checkout/DeliveryAndPayment', 'countries'],
    ['a delivery limit, before an order', 'components/Checkout/DeliveryAndPayment', 'pickup_only'],
    ['the sign-up terms consent', 'components/Account/Signup/Form', 'terms.privacy'],
    ['the social sign-in terms consent', 'components/Account/Provider/List', 'terms.before'],
    ['the webside social sign-in privacy link', 'components/variants/webside/Account/Provider/List', 'terms.privacy'],
    ['the contact form data consent', 'components/ContactForm', 'consent'],
    ['the contact form privacy link', 'components/ContactForm', 'privacy'],
    ['the webside sign-up consent sentence', 'components/variants/webside/Account/Signup/Form', 'i_approve'],
    ['the webside sign-up terms link', 'components/variants/webside/Account/Signup/Form', 'terms'],
    ['the provider sign-up terms consent', 'components/Account/ProviderSignup', 'terms.before'],
    ['the webside provider sign-up consent sentence', 'components/variants/webside/Account/ProviderSignup', 'i_approve'],
    ['the webside provider sign-up terms link', 'components/variants/webside/Account/ProviderSignup', 'terms'],
    ['the word that marks a sign-up box optional', 'components/Account/Signup/Form', 'optional'],
    ['the word that marks a checkout box optional', 'components/Checkout/ConsentOptIn', 'optional'],
    ['the sentence on where reviews come from', 'components/Product/Reviews/Section', 'origin'],
    ['the verified-purchase badge that sentence names', 'components/Product/Reviews/Item', 'verified'],
  ])('locks %s', (_label, namespace, key) => {
    expect(isLockedText(namespace, key)).toBe(true)
  })

  it.each([
    ['a text of another product component', 'components/Product/Card', 'label'],
    ['the safety section\'s word that a link opens a new tab', 'components/Product/Safety', 'new_tab'],
    ['the line under a link to YouTube', 'global', 'video_embed.opens_on_youtube'],
    ['a text of a component that merely mentions cookies', 'components/Chrome/Footer', 'cookie_settings'],
    ['the legal page description', 'components/Storefront/Legal', 'legal.terms-of-use.description'],
    ['a breadcrumb title that is not a legal page', 'global', 'breadcrumb.items.about.label'],
    ['a global text', 'global', 'cart.empty'],
    ['a withdrawal confirmation text that is not the acknowledgement', 'components/Withdrawal/Confirm', 'reason'],
    ['a key that only ends like the order button', 'global', 'checkout.place_order_hint'],
    ['a component key shaped like a locked global key', 'components/Demo/Greeting', 'validation.required'],
    ['the contact form tick-the-box prompt', 'components/ContactForm', 'consent_required'],
    ['a sign-up text that is not its terms', 'components/Account/Signup/Form', 'email'],
  ])('leaves %s editable', (_label, namespace, key) => {
    expect(isLockedText(namespace, key)).toBe(false)
  })
})
