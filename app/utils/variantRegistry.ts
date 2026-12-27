import type { AsyncComponentLoader, Component } from 'vue'

/**
 * Per-tenant CHROME and PAGE-BODY registry.
 *
 * The page builder resolves section variants through `componentRegistry`
 * (`<type>@<schema>` → `<type>` → skipped). Chrome and page bodies are
 * the opposite shape: a default MUST exist, a variant is the exception,
 * and nothing is lazily hydrated (chrome is above the fold on every
 * route; a body IS the page). Same idea, different contract — hence a
 * second registry rather than more entries in the first.
 *
 * Every `app/pages/**.vue` is a thin shell: it keeps only what Nuxt
 * extracts from page files at build time (`definePageMeta`,
 * `defineRouteRules`) and renders `resolvePage(key, schema)`. Everything
 * a visitor sees lives in `app/components/Storefront/` (the platform
 * default) or in `app/components/variants/<schema>/` (a tenant that
 * keeps, or specifies, its own design). Which body a tenant gets is a
 * presentation concern resolved here at runtime; routes, middleware and
 * robots rules never fork.
 *
 * Everything is a lazy chunk: `error.vue` imports this file and is
 * statically imported by nuxt-root, so a static component import here
 * would land in the entry chunk of every page. SSR records the modules a
 * render actually used and emits their `modulepreload`, so the extra
 * hop costs nothing on first paint.
 */

export type ChromeKey = 'navbar' | 'footer' | 'mobile_nav' | 'checkout_header' | 'checkout_frame' | 'account_shell' | 'auth_frame' | 'cookie_consent' | 'assistant' | 'page_frame'

/**
 * Optional chrome: only designs listed in `optionalChrome` mount it;
 * every other design gets `null` and downloads no chunk or stylesheet
 * for it.
 */
export type OptionalChromeKey = 'accessibility_toolbar'

export type PageKey
  = | 'home'
    | 'products'
    | 'products-category'
    | 'product'
    | 'search'
    | 'blog'
    | 'blog-post'
    | 'blog-category'
    | 'blog-author'
    | 'blog-categories'
    | 'offers'
    | 'gift-cards'
    | 'gift-cards-success'
    | 'loyalty-program'
    | 'cart-page'
    | 'cart'
    | 'checkout'
    | 'confirmation-page'
    | 'checkout-success'
    | 'template-page'
    | 'message-page'
    | 'brand-page'
    | 'legal'
    | 'info'
    | 'custom-page'
    | 'error'
    | 'login'
    | 'login-code'
    | 'login-code-confirm'
    | 'signup'
    | 'signup-passkey'
    | 'signup-passkey-create'
    | 'password-reset'
    | 'password-reset-key'
    | 'verify-email'
    | 'provider-callback'
    | 'provider-signup'
    | '2fa-authenticate-totp'
    | '2fa-authenticate-webauthn'
    | '2fa-authenticate-recovery-codes'
    | 'newsletter-confirm'
    | 'product-alert-confirm'
    | 'email-unsubscribe'
    | 'account'
    | 'account-2fa'
    | 'account-2fa-recovery-codes-generate'
    | 'account-2fa-recovery-codes'
    | 'account-2fa-totp-activate'
    | 'account-2fa-totp-deactivate'
    | 'account-2fa-webauthn-add'
    | 'account-2fa-webauthn'
    | 'account-addresses-id-edit'
    | 'account-addresses'
    | 'account-addresses-new'
    | 'account-business'
    | 'account-email'
    | 'account-favourites-posts'
    | 'account-favourites-products'
    | 'account-gift-cards'
    | 'account-loyalty'
    | 'account-notifications'
    | 'account-orders-id'
    | 'account-orders'
    | 'account-password-change'
    | 'account-providers'
    | 'account-reviews'
    | 'account-security'
    | 'account-sessions'
    | 'account-settings'
    | 'account-settings-privacy'
    | 'account-subscriptions'
    | 'reauthenticate'
    | 'reauthenticate-code'
    | 'reauthenticate-code-confirm'
    | '2fa-reauthenticate-totp'
    | '2fa-reauthenticate-webauthn'
    | '2fa-reauthenticate-recovery-codes'

/** The bodies of the pages a mail's or a payment's own address opens, which `Storefront/MessagePage.vue` draws. */
export type MessagePageKey = Extract<PageKey, 'newsletter-confirm' | 'product-alert-confirm' | 'email-unsubscribe' | 'gift-cards-success'>

const lazy = (loader: AsyncComponentLoader) => lazyComponent(loader)

const chromeDefaults: Record<ChromeKey, Component> = {
  navbar: lazy(() => import('~/components/Chrome/Navbar.vue')),
  footer: lazy(() => import('~/components/Chrome/Footer.vue')),
  mobile_nav: lazy(() => import('~/components/MobileBottomNav.vue')),
  checkout_header: lazy(() => import('~/components/Chrome/CheckoutHeader.vue')),
  checkout_frame: lazy(() => import('~/components/Chrome/CheckoutFrame.vue')),
  account_shell: lazy(() => import('~/components/Chrome/AccountShell.vue')),
  auth_frame: lazy(() => import('~/components/Chrome/AuthFrame.vue')),
  cookie_consent: lazy(() => import('~/components/Chrome/CookieConsent.vue')),
  assistant: lazy(() => import('~/components/Chrome/Assistant.vue')),
  page_frame: lazy(() => import('~/components/Chrome/PageFrame.vue')),
}

// Every design gathers the sign-in and two-step pages into one Security
// page; their own routes show it too.
const securityPage = lazy(() => import('~/components/Storefront/Account/Security.vue'))
const websideSecurityPage = lazy(() => import('~/components/variants/webside/Storefront/Account/Security.vue'))

const pageDefaults: Record<PageKey, Component> = {
  'home': lazy(() => import('~/components/Storefront/Home.vue')),
  'products': lazy(() => import('~/components/Storefront/ProductsIndex.vue')),
  'products-category': lazy(() => import('~/components/Storefront/ProductsCategory.vue')),
  // One page body for every design, in the file of each design's anchor (it says why).
  'product': lazy(() => import('~/components/Storefront/Product/Main.vue').then(file => file.ProductPage)),
  'search': lazy(() => import('~/components/Storefront/SearchPage.vue')),
  'blog': lazy(() => import('~/components/Storefront/BlogIndex.vue')),
  'blog-post': lazy(() => import('~/components/Storefront/BlogPost.vue')),
  'blog-category': lazy(() => import('~/components/Storefront/BlogCategory.vue')),
  'blog-author': lazy(() => import('~/components/Storefront/BlogAuthor.vue')),
  'blog-categories': lazy(() => import('~/components/Storefront/BlogCategories.vue')),
  'offers': lazy(() => import('~/components/Storefront/Offers.vue')),
  'gift-cards': lazy(() => import('~/components/Storefront/GiftCards.vue')),
  'gift-cards-success': lazy(() => import('~/components/Storefront/GiftCardsSuccess.vue')),
  'loyalty-program': lazy(() => import('~/components/Storefront/LoyaltyProgram.vue')),
  'cart-page': lazy(() => import('~/components/Storefront/CartPage.vue')),
  'cart': lazy(() => import('~/components/Storefront/Cart.vue')),
  'checkout': lazy(() => import('~/components/Storefront/Checkout.vue')),
  'confirmation-page': lazy(() => import('~/components/Storefront/ConfirmationPage.vue')),
  'checkout-success': lazy(() => import('~/components/Storefront/CheckoutSuccess.vue')),
  'template-page': lazy(() => import('~/components/Storefront/TemplatePage.vue')),
  'message-page': lazy(() => import('~/components/Storefront/MessagePage.vue')),
  'brand-page': lazy(() => import('~/components/Storefront/BrandPage.vue')),
  'legal': lazy(() => import('~/components/Storefront/Legal.vue')),
  'info': lazy(() => import('~/components/Storefront/Info.vue')),
  'custom-page': lazy(() => import('~/components/Storefront/CustomPage.vue')),
  'error': lazy(() => import('~/components/ErrorScreen.vue')),
  'login': lazy(() => import('~/components/Storefront/Auth/Login.vue')),
  'login-code': lazy(() => import('~/components/Storefront/Auth/LoginCode.vue')),
  'login-code-confirm': lazy(() => import('~/components/Storefront/Auth/LoginCodeConfirm.vue')),
  'signup': lazy(() => import('~/components/Storefront/Auth/Signup.vue')),
  'signup-passkey': lazy(() => import('~/components/Storefront/Auth/SignupPasskey.vue')),
  'signup-passkey-create': lazy(() => import('~/components/Storefront/Auth/SignupPasskeyCreate.vue')),
  'password-reset': lazy(() => import('~/components/Storefront/Auth/PasswordReset.vue')),
  'password-reset-key': lazy(() => import('~/components/Storefront/Auth/PasswordResetKey.vue')),
  'verify-email': lazy(() => import('~/components/Storefront/Auth/VerifyEmail.vue')),
  'provider-callback': lazy(() => import('~/components/Storefront/Auth/ProviderCallback.vue')),
  'provider-signup': lazy(() => import('~/components/Storefront/Auth/ProviderSignup.vue')),
  '2fa-authenticate-totp': lazy(() => import('~/components/Storefront/Auth/TwoFactorTotp.vue')),
  '2fa-authenticate-webauthn': lazy(() => import('~/components/Storefront/Auth/TwoFactorWebauthn.vue')),
  '2fa-authenticate-recovery-codes': lazy(() => import('~/components/Storefront/Auth/TwoFactorRecoveryCodes.vue')),
  'newsletter-confirm': lazy(() => import('~/components/Storefront/NewsletterConfirm.vue')),
  'product-alert-confirm': lazy(() => import('~/components/Storefront/ProductAlertConfirm.vue')),
  'email-unsubscribe': lazy(() => import('~/components/Storefront/EmailUnsubscribe.vue')),
  'account': lazy(() => import('~/components/Storefront/Account/Overview.vue')),
  'account-2fa': securityPage,
  'account-2fa-recovery-codes-generate': lazy(() => import('~/components/Storefront/Account/TwoFactorRecoveryCodesGenerate.vue')),
  'account-2fa-recovery-codes': lazy(() => import('~/components/Storefront/Account/TwoFactorRecoveryCodes.vue')),
  'account-2fa-totp-activate': lazy(() => import('~/components/Storefront/Account/TwoFactorTotpActivate.vue')),
  'account-2fa-totp-deactivate': lazy(() => import('~/components/Storefront/Account/TwoFactorTotpDeactivate.vue')),
  'account-2fa-webauthn-add': lazy(() => import('~/components/Storefront/Account/TwoFactorWebauthnAdd.vue')),
  'account-2fa-webauthn': securityPage,
  'account-addresses-id-edit': lazy(() => import('~/components/Storefront/Account/AddressEdit.vue')),
  'account-addresses': lazy(() => import('~/components/Storefront/Account/Addresses.vue')),
  'account-addresses-new': lazy(() => import('~/components/Storefront/Account/AddressNew.vue')),
  'account-business': lazy(() => import('~/components/Storefront/Account/Business.vue')),
  'account-email': securityPage,
  'account-favourites-posts': lazy(() => import('~/components/Storefront/Account/FavouritePosts.vue')),
  'account-favourites-products': lazy(() => import('~/components/Storefront/Account/FavouriteProducts.vue')),
  'account-gift-cards': lazy(() => import('~/components/Storefront/Account/GiftCards.vue')),
  'account-loyalty': lazy(() => import('~/components/Storefront/Account/Loyalty.vue')),
  'account-notifications': lazy(() => import('~/components/Storefront/Account/Notifications.vue')),
  'account-orders-id': lazy(() => import('~/components/Storefront/Account/OrderDetail.vue')),
  'account-orders': lazy(() => import('~/components/Storefront/Account/Orders.vue')),
  'account-password-change': lazy(() => import('~/components/Storefront/Account/PasswordChange.vue')),
  'account-providers': securityPage,
  'account-reviews': lazy(() => import('~/components/Storefront/Account/Reviews.vue')),
  'account-security': securityPage,
  'account-sessions': securityPage,
  'account-settings': lazy(() => import('~/components/Storefront/Account/Settings.vue')),
  'account-settings-privacy': lazy(() => import('~/components/Storefront/Account/Privacy.vue')),
  'account-subscriptions': lazy(() => import('~/components/Storefront/Account/Subscriptions.vue')),
  'reauthenticate': lazy(() => import('~/components/Storefront/Auth/Reauthenticate.vue')),
  'reauthenticate-code': lazy(() => import('~/components/Storefront/Auth/ReauthenticateByCode.vue')),
  'reauthenticate-code-confirm': lazy(() => import('~/components/Storefront/Auth/ReauthenticateByCodeConfirm.vue')),
  '2fa-reauthenticate-totp': lazy(() => import('~/components/Storefront/Auth/TwoFactorReauthenticateTotp.vue')),
  '2fa-reauthenticate-webauthn': lazy(() => import('~/components/Storefront/Auth/TwoFactorReauthenticateWebauthn.vue')),
  '2fa-reauthenticate-recovery-codes': lazy(() => import('~/components/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes.vue')),
}

/**
 * Tenant variants, keyed `<kind>:<key>@<schema>`. A tenant listed here
 * downloads its own chunk and never the default's; a tenant absent from
 * it never downloads a variant.
 *
 * «Εκ φύσεως Φυτειάς» ships its own header and footer: a co-operative
 * with no online shop and a paper-and-ink design of its own — see
 * `app/components/Chrome/variants/ekfyseosfyteias/`.
 * Its blog is presented as «Δράσεις» (activities), index and post, under
 * `app/components/variants/ekfyseosfyteias/`.
 */
const variants: Record<string, Component> = {
  'chrome:navbar@ekfyseosfyteias': lazy(() => import('~/components/Chrome/variants/ekfyseosfyteias/Navbar.vue')),
  'chrome:footer@ekfyseosfyteias': lazy(() => import('~/components/Chrome/variants/ekfyseosfyteias/Footer.vue')),
  'page:blog@ekfyseosfyteias': lazy(() => import('~/components/variants/ekfyseosfyteias/Storefront/BlogIndex.vue')),
  'page:blog-post@ekfyseosfyteias': lazy(() => import('~/components/variants/ekfyseosfyteias/Storefront/BlogPost.vue')),

  // webside: the first store with its own design, its templates under
  // app/components/variants/webside/ (its look changes only on purpose).
  // Every page body and every piece of chrome — a key missing here
  // would hand webside the redesign (test/unit/app/utils/variantRegistry.spec.ts).
  'chrome:navbar@webside': lazy(() => import('~/components/variants/webside/Chrome/Navbar.vue')),
  'chrome:footer@webside': lazy(() => import('~/components/variants/webside/Chrome/Footer.vue')),
  'chrome:mobile_nav@webside': lazy(() => import('~/components/variants/webside/MobileBottomNav.vue')),
  'chrome:checkout_header@webside': lazy(() => import('~/components/variants/webside/Chrome/CheckoutHeader.vue')),
  'chrome:checkout_frame@webside': lazy(() => import('~/components/variants/webside/Chrome/CheckoutFrame.vue')),
  'chrome:account_shell@webside': lazy(() => import('~/components/variants/webside/Chrome/AccountShell.vue')),
  'chrome:auth_frame@webside': lazy(() => import('~/components/variants/webside/Chrome/AuthFrame.vue')),
  // Likewise the shopping assistant: the shared `Chat/*` widget.
  'chrome:assistant@webside': lazy(() => import('~/components/Chat/Widget.vue')),
  'chrome:page_frame@webside': lazy(() => import('~/components/variants/webside/Page/Frame.vue')),
  'page:home@webside': lazy(() => import('~/components/variants/webside/Storefront/Home.vue')),
  'page:products@webside': lazy(() => import('~/components/variants/webside/Storefront/ProductsIndex.vue')),
  'page:product@webside': lazy(() => import('~/components/variants/webside/Storefront/ProductDetail.vue').then(file => file.ProductPage)),
  'page:products-category@webside': lazy(() => import('~/components/variants/webside/Storefront/ProductsCategory.vue')),
  'page:search@webside': lazy(() => import('~/components/variants/webside/Storefront/SearchPage.vue')),
  'page:blog@webside': lazy(() => import('~/components/variants/webside/Storefront/BlogIndex.vue')),
  'page:blog-post@webside': lazy(() => import('~/components/variants/webside/Storefront/BlogPost.vue')),
  'page:blog-category@webside': lazy(() => import('~/components/variants/webside/Storefront/BlogCategory.vue')),
  'page:blog-author@webside': lazy(() => import('~/components/variants/webside/Storefront/BlogAuthor.vue')),
  'page:blog-categories@webside': lazy(() => import('~/components/variants/webside/Storefront/BlogCategories.vue')),
  'page:offers@webside': lazy(() => import('~/components/variants/webside/Storefront/Offers.vue')),
  'page:gift-cards@webside': lazy(() => import('~/components/variants/webside/Storefront/GiftCards.vue')),
  'page:gift-cards-success@webside': lazy(() => import('~/components/variants/webside/Storefront/GiftCardsSuccess.vue')),
  'page:loyalty-program@webside': lazy(() => import('~/components/variants/webside/Storefront/LoyaltyProgram.vue')),
  'page:cart@webside': lazy(() => import('~/components/variants/webside/Storefront/Cart.vue')),
  'page:checkout@webside': lazy(() => import('~/components/variants/webside/Storefront/Checkout.vue')),
  'page:checkout-success@webside': lazy(() => import('~/components/variants/webside/Storefront/CheckoutSuccess.vue')),
  'page:brand-page@webside': lazy(() => import('~/components/variants/webside/Storefront/BrandPage.vue')),
  'page:legal@webside': lazy(() => import('~/components/variants/webside/Storefront/Legal.vue')),
  'page:info@webside': lazy(() => import('~/components/variants/webside/Storefront/Info.vue')),
  'page:custom-page@webside': lazy(() => import('~/components/variants/webside/Storefront/CustomPage.vue')),
  'page:error@webside': lazy(() => import('~/components/variants/webside/ErrorScreen.vue')),
  'page:login@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/Login.vue')),
  'page:login-code@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/LoginCode.vue')),
  'page:login-code-confirm@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/LoginCodeConfirm.vue')),
  'page:signup@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/Signup.vue')),
  'page:signup-passkey@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/SignupPasskey.vue')),
  'page:signup-passkey-create@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/SignupPasskeyCreate.vue')),
  'page:password-reset@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/PasswordReset.vue')),
  'page:password-reset-key@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/PasswordResetKey.vue')),
  'page:verify-email@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/VerifyEmail.vue')),
  'page:provider-callback@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/ProviderCallback.vue')),
  'page:provider-signup@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/ProviderSignup.vue')),
  'page:2fa-authenticate-totp@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorTotp.vue')),
  'page:2fa-authenticate-webauthn@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorWebauthn.vue')),
  'page:2fa-authenticate-recovery-codes@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorRecoveryCodes.vue')),
  // The account area, the re-auth pages and the newsletter and product alert confirmations
  // joined webside's design later than the rest, from the defaults webside rendered
  // then. Where a default had already drifted from its first webside copy,
  // the version webside showed in these pages is kept apart under
  // `variants/webside/AccountArea/`.
  'page:newsletter-confirm@webside': lazy(() => import('~/components/variants/webside/Storefront/NewsletterConfirm.vue')),
  'page:product-alert-confirm@webside': lazy(() => import('~/components/variants/webside/Storefront/ProductAlertConfirm.vue')),
  'page:email-unsubscribe@webside': lazy(() => import('~/components/variants/webside/Storefront/EmailUnsubscribe.vue')),
  'page:account@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Overview.vue')),
  'page:account-2fa@webside': websideSecurityPage,
  'page:account-2fa-recovery-codes-generate@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/TwoFactorRecoveryCodesGenerate.vue')),
  'page:account-2fa-recovery-codes@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/TwoFactorRecoveryCodes.vue')),
  'page:account-2fa-totp-activate@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/TwoFactorTotpActivate.vue')),
  'page:account-2fa-totp-deactivate@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/TwoFactorTotpDeactivate.vue')),
  'page:account-2fa-webauthn-add@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/TwoFactorWebauthnAdd.vue')),
  'page:account-2fa-webauthn@webside': websideSecurityPage,
  'page:account-addresses-id-edit@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/AddressEdit.vue')),
  'page:account-addresses@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Addresses.vue')),
  'page:account-addresses-new@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/AddressNew.vue')),
  'page:account-business@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Business.vue')),
  'page:account-email@webside': websideSecurityPage,
  'page:account-favourites-posts@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/FavouritePosts.vue')),
  'page:account-favourites-products@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/FavouriteProducts.vue')),
  'page:account-gift-cards@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/GiftCards.vue')),
  'page:account-loyalty@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Loyalty.vue')),
  'page:account-notifications@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Notifications.vue')),
  'page:account-orders-id@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/OrderDetail.vue')),
  'page:account-orders@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Orders.vue')),
  'page:account-password-change@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/PasswordChange.vue')),
  'page:account-providers@webside': websideSecurityPage,
  'page:account-security@webside': websideSecurityPage,
  // The reviews UI is one implementation for every store: this entry is
  // only webside's page frame around the platform's own body.
  'page:account-reviews@webside': lazy(() => import('~/components/variants/webside/AccountArea/Page/Reviews.vue')),
  'page:account-sessions@webside': websideSecurityPage,
  'page:account-settings@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Settings.vue')),
  'page:account-settings-privacy@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Privacy.vue')),
  'page:account-subscriptions@webside': lazy(() => import('~/components/variants/webside/Storefront/Account/Subscriptions.vue')),
  'page:reauthenticate@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/Reauthenticate.vue')),
  'page:reauthenticate-code@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/ReauthenticateByCode.vue')),
  'page:reauthenticate-code-confirm@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/ReauthenticateByCodeConfirm.vue')),
  'page:2fa-reauthenticate-totp@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorReauthenticateTotp.vue')),
  'page:2fa-reauthenticate-webauthn@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorReauthenticateWebauthn.vue')),
  'page:2fa-reauthenticate-recovery-codes@webside': lazy(() => import('~/components/variants/webside/Storefront/Auth/TwoFactorReauthenticateRecoveryCodes.vue')),
}

/**
 * Optional chrome, keyed `<key>@<schema>`. `Chrome/SkipLink.vue`, which every
 * layout and the shared error page open with, draws it, so every page —
 * checkout and sign-in included — has it in the designs that offer it,
 * while other designs download nothing for it.
 */
const optionalChrome: Record<string, Component> = {
  'accessibility_toolbar@ekfyseosfyteias': lazy(() => import('~/components/Chrome/AccessibilityToolbar.vue')),
}

/**
 * PARTS: the pieces of a SHARED component that a design draws its own way.
 *
 * A shared section (the `hero_showcase` product card, `Product/Spotlight`)
 * is the same in every design, but the controls a shopper buys with are the
 * store's own: webside's add-to-cart button and restock alert behave
 * differently from the platform's. A part names such a control, and each
 * design registers the component it draws it with, plus how that
 * component's props are spelt from what the shared component knows
 * (`DesignPartInput`): the two designs' restock alerts take different props,
 * and an attribute one does not declare would fall through onto its root.
 * A design with no entry gets the platform's part.
 *
 * `search_field` is the store's search field inside a shared section (the
 * hero's, the search band's): each design's own field and the palette it
 * opens, so a page has one search whichever field a shopper uses, the
 * header's included.
 *
 * `sign_in` is the design's sign-in over the page (`v-model` opens it), for a
 * shared section's button that needs an account.
 */
/** What a shared component knows when it asks for a product's part. */
export interface DesignPartInput {
  product: ProductCard
  /** The product's name in the page's language. */
  name: string
  /** The add-to-cart button's visible label ("Add to cart"). */
  addToCartLabel: string
  /** The add-to-cart button's accessible name, which contains the label (WCAG 2.5.3: "Add to cart: «name»"). */
  addToCartName: string
  /** The button's icon before its label rather than after, where the design's control can (a bold card). */
  leadingIcon?: boolean
}

/** What a shared section knows when it asks for the store's search field. */
export interface SearchFieldPartInput {
  /** The field's own wording, a section's setting, in place of the design's. */
  placeholder?: string
  /** `lg`: a hero's field (`Search/Input` says what it draws). */
  size?: 'md' | 'lg'
}

/** What a band of products knows when it asks for one product's card. */
export interface ProductCardPartInput {
  product: ProductCard
  showAddToCart: boolean
}

/** What a band of products knows when it asks for its grid of them. */
export interface ProductGridPartInput {
  items: readonly ProductCard[]
  showAddToCart: boolean
  /** How many products a phone shows: `phoneHidden(phoneLimit, index)` marks the rest. */
  phoneLimit?: number
  /** The categories the grid's last tile lists (`PageSection/ProductsCategoryTile`); none, no tile. */
  categories: readonly ProductCategory[]
  tile: CategoryTileTexts
}

/** What the recently viewed section knows when it asks for its rail. */
export interface RecentlyViewedPartInput {
  /** The store's own heading for the section. */
  heading?: string
  /** That heading, else the section's own wording. */
  label: string
}

/** What a band of blog posts knows when it asks for its list of them. */
export interface BlogPostListPartInput {
  posts: BlogPost[]
  categoryName: (id: number) => string | undefined
  /** More posts are added below, so every one must be in sight. */
  stacked?: boolean
}

/** What each part is asked with. */
interface DesignPartInputs {
  product_card: ProductCardPartInput
  product_grid: ProductGridPartInput
  recently_viewed: RecentlyViewedPartInput
  blog_category_slider: { categories: BlogCategory[] }
  blog_post_list: BlogPostListPartInput
  picture_carousel: HeroSlidesInput
  product_add_to_cart: DesignPartInput
  product_restock_alert: DesignPartInput
  language_switcher: Record<never, never>
  search_field: SearchFieldPartInput
  sign_in: Record<never, never>
}

export type DesignPartKey = keyof DesignPartInputs

export interface DesignPart<K extends DesignPartKey = DesignPartKey> {
  component: Component
  /** The props this design's component takes for what the shared component knows. */
  props: (input: DesignPartInputs[K]) => Record<string, unknown>
}

type DesignParts = { [K in DesignPartKey]: DesignPart<K> }

/** `part:<key>@<schema>`: a design's own component for a part. */
type PartVariants = { [K in DesignPartKey as `part:${K}@${string}`]?: DesignPart<K> }

const partDefaults: DesignParts = {
  product_add_to_cart: {
    component: lazy(() => import('~/components/Button/Product/AddToCart.vue')),
    props: ({ product, addToCartLabel, addToCartName }) => ({ product, text: addToCartName, label: addToCartLabel }),
  },
  product_restock_alert: {
    component: lazy(() => import('~/components/Product/RestockAlert.vue')),
    props: ({ product, name }) => ({ productId: product.id, productName: name, productImage: product.mainImagePath }),
  },
  language_switcher: {
    component: lazy(() => import('~/components/Language/Switcher.vue')),
    props: () => ({}),
  },
  search_field: {
    component: lazy(() => import('~/components/Search/Input.vue')),
    props: ({ placeholder, size }) => ({ placeholder, size }),
  },
  sign_in: {
    component: lazy(() => import('~/components/Account/Login/FormModal.vue')),
    props: () => ({}),
  },
  // A slide is no list, so the card's root is not an `<li>`.
  product_card: {
    component: lazy(() => import('~/components/Product/Card.vue')),
    props: ({ product, showAddToCart }) => ({ as: 'div', product, showAddToCartButton: showAddToCart }),
  },
  product_grid: {
    component: lazy(() => import('~/components/Products/BandGrid.vue')),
    props: input => ({ ...input }),
  },
  recently_viewed: {
    component: lazy(() => import('~/components/Product/RecentlyViewedBand.vue')),
    props: ({ label }) => ({ heading: label }),
  },
  blog_category_slider: {
    component: lazy(() => import('~/components/Blog/Categories/Slider.vue')),
    props: ({ categories }) => ({ categories }),
  },
  blog_post_list: {
    component: lazy(() => import('~/components/Blog/Rail.vue')),
    props: ({ posts, categoryName, stacked }) => ({ posts, categoryName, stacked }),
  },
  picture_carousel: {
    component: lazy(() => import('~/components/PageSection/HeroCarousel.vue')),
    props: input => ({ ...input }),
  },
}

/** A design's own parts, keyed `part:<key>@<schema>`. */
const partVariants: PartVariants = {
  // webside's button names itself by its visible text.
  'part:product_add_to_cart@webside': {
    component: lazy(() => import('~/components/variants/webside/Button/Product/AddToCart.vue')),
    props: ({ product, addToCartLabel, leadingIcon }) => ({ product, text: addToCartLabel, leadingIcon }),
  },
  'part:product_restock_alert@webside': {
    component: lazy(() => import('~/components/variants/webside/Product/NotifyMe.vue')),
    props: ({ product }) => ({ productId: product.id, kind: 'restock' }),
  },
  // webside's own field and the palette it opens, the header's: one search on the page.
  'part:search_field@webside': {
    component: lazy(() => import('~/components/variants/webside/Search/Input.vue')),
    props: ({ placeholder, size }) => ({ placeholder, size }),
  },
  'part:language_switcher@webside': {
    component: lazy(() => import('~/components/variants/webside/Language/Switcher.vue')),
    props: () => ({}),
  },
  'part:language_switcher@ekfyseosfyteias': {
    component: lazy(() => import('~/components/Chrome/variants/ekfyseosfyteias/LanguageSwitch.vue')),
    props: () => ({}),
  },
  'part:sign_in@webside': {
    component: lazy(() => import('~/components/variants/webside/Account/Login/FormModal.vue')),
    props: () => ({}),
  },
  // webside's own cards, in the shared sections.
  'part:product_card@webside': {
    component: lazy(() => import('~/components/variants/webside/Product/Card.vue')),
    props: ({ product, showAddToCart }) => ({ as: 'div', product, showAddToCartButton: showAddToCart }),
  },
  'part:product_grid@webside': {
    component: lazy(() => import('~/components/variants/webside/Product/BandGrid.vue')),
    props: input => ({ ...input }),
  },
  // Its rail has a heading of its own, worded for this design.
  'part:recently_viewed@webside': {
    component: lazy(() => import('~/components/variants/webside/Product/RecentlyViewed.vue')),
    props: ({ heading }) => ({ heading, class: 'w-full md:p-0!' }),
  },
  'part:blog_category_slider@webside': {
    component: lazy(() => import('~/components/variants/webside/Blog/Categories/Slider.vue')),
    props: ({ categories }) => ({ categories }),
  },
  'part:blog_post_list@webside': {
    component: lazy(() => import('~/components/variants/webside/Blog/Post/BandGrid.vue')),
    props: ({ posts }) => ({ posts }),
  },
  'part:picture_carousel@webside': {
    component: lazy(() => import('~/components/variants/webside/PictureCarousel.vue')),
    props: input => ({ ...input }),
  },
}

/**
 * Layouts chosen by the tenant's design rather than by the page.
 *
 * A page file fixes its layout at build time (`definePageMeta`), so a
 * page cannot ask for a different one per store. Instead the page names
 * a KIND of page and `middleware/design-layout.global.ts` resolves it
 * per request: the sign-in pages are drawn in the `auth-split` layout in
 * the Volt design, and keep the layout their page file names on a store
 * with its own design.
 */
export type LayoutKind = 'auth'

const designLayouts = {
  auth: 'auth-split',
} as const satisfies Record<LayoutKind, string>

/** The layout for `kind` in the tenant's design, or `null` to keep the page's own. */
export function resolveLayout(kind: LayoutKind, tenantSchema?: string | null): (typeof designLayouts)[LayoutKind] | null {
  return resolveDesign(tenantSchema) ? designLayouts[kind] : null
}

/** The tenant's chrome for `key`, or the platform's. Always a component. */
export function resolveChrome(key: ChromeKey, tenantSchema?: string | null): Component {
  return (tenantSchema && variants[`chrome:${key}@${tenantSchema}`]) || chromeDefaults[key]
}

/** The tenant's optional chrome for `key`, or `null` when the design does not offer it. */
export function resolveOptionalChrome(key: OptionalChromeKey, tenantSchema?: string | null): Component | null {
  return (tenantSchema && optionalChrome[`${key}@${tenantSchema}`]) || null
}

/** The tenant's page body for `key`, or the platform's. Always a component. */
export function resolvePage(key: PageKey, tenantSchema?: string | null): Component {
  return (tenantSchema && variants[`page:${key}@${tenantSchema}`]) || pageDefaults[key]
}

/** The tenant's design part for `key`, or the platform's. */
export function resolvePart<K extends DesignPartKey>(key: K, tenantSchema?: string | null): DesignPart<K>
export function resolvePart(key: DesignPartKey, tenantSchema?: string | null): DesignParts[DesignPartKey] {
  return (tenantSchema ? partVariants[`part:${key}@${tenantSchema}`] : undefined) ?? partDefaults[key]
}
