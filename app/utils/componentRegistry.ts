import type { AsyncComponentLoader, Component } from 'vue'
import { defineAsyncComponent, hydrateOnIdle, hydrateOnVisible } from 'vue'

/**
 * Page-builder section registry.
 *
 * Keys are Django ``ComponentType`` values, optionally suffixed
 * ``:<page-type>`` for the drawing one page has of its own, and
 * ``@<tenant-schema>`` for tenant-specific VARIANTS — ordinary
 * shared-bundle components under ``PageSection/variants/<schema>/``,
 * registered here under the suffixed key. ``defineAsyncComponent``
 * makes every entry its own lazy chunk, so a tenant never downloads
 * another tenant's variant (or any section its layout doesn't use).
 *
 * Hydration strategies (Vue 3.5 lazy hydration — the Renderer mounts
 * sections via ``<component :is>``, so Nuxt's template-level
 * ``hydrate-on-visible`` prop does not apply here):
 *
 * - ``eagerSection`` — heroes, the LCP / above-the-fold content, which
 *   per Nuxt guidance should not defer hydration, and the pages' anchors.
 * - ``lazySection`` — ``hydrateOnVisible``: a page-builder page renders
 *   many sections but the visitor sees one screenful; deferring
 *   below-the-fold hydration cut the homepage's mobile main-thread work
 *   (PSI mobile 67, 2026-08-28 pass). The 250px rootMargin hydrates a
 *   section just before it scrolls into view. NOTE (verified against
 *   @vue/runtime-core 3.5.41): the chunk still DOWNLOADS eagerly —
 *   only the hydration walk (render + reactivity + listeners) defers.
 * - ``idleSection`` — ``hydrateOnIdle`` for sections whose SSR output
 *   can be an empty comment node (client-only data): Vue's
 *   ``hydrateOnVisible`` observes only real Elements, so an empty
 *   section would NEVER hydrate under it (verified in the 3.5.41
 *   source: ``forEach((el) => { if (!(el instanceof Element)) return; … })``).
 */
const eagerSection = (loader: AsyncComponentLoader) => lazyComponent(loader)
const lazySection = (loader: AsyncComponentLoader) => lazyComponent(loader, { hydrate: hydrateOnVisible({ rootMargin: '250px' }) })
const idleSection = (loader: AsyncComponentLoader) => lazyComponent(loader, { hydrate: hydrateOnIdle() })

export const componentRegistry: Record<string, Component> = {
  'hero_banner': eagerSection(() => import('~/components/PageSection/HeroBanner.vue')),
  'hero_carousel': eagerSection(() => import('~/components/PageSection/HeroSlides.vue')),
  'hero_showcase': eagerSection(() => import('~/components/PageSection/HeroShowcase.vue')),
  'products_slider': lazySection(() => import('~/components/PageSection/ProductsSlider.vue')),
  'products_grid': lazySection(() => import('~/components/PageSection/ProductsGrid.vue')),
  'featured_products': lazySection(() => import('~/components/PageSection/ProductsGrid.vue')),
  'product_categories': lazySection(() => import('~/components/PageSection/ProductCategories.vue')),
  'blog_categories': lazySection(() => import('~/components/PageSection/BlogCategories.vue')),
  'blog_posts_carousel': lazySection(() => import('~/components/PageSection/BlogPostsCarousel.vue')),
  // One band, two section types, the list with the design's own cards. The
  // paginated list belongs to `/blog`, where the route query it reads
  // actually means something.
  'blog_posts_grid': lazySection(() => import('~/components/PageSection/BlogPosts.vue')),
  'blog_posts_list': lazySection(() => import('~/components/PageSection/BlogPostsList.vue')),
  // SSR renders nothing (history lives in localStorage) — see idleSection.
  'recently_viewed': idleSection(() => import('~/components/PageSection/RecentlyViewed.vue')),
  'rich_text': lazySection(() => import('~/components/PageSection/RichText.vue')),
  'cta_banner': lazySection(() => import('~/components/PageSection/CtaBanner.vue')),
  'newsletter_signup': lazySection(() => import('~/components/PageSection/NewsletterSignup.vue')),
  'testimonials': lazySection(() => import('~/components/PageSection/Testimonials.vue')),
  'spacer': lazySection(() => import('~/components/PageSection/Spacer.vue')),
  'divider': lazySection(() => import('~/components/PageSection/Divider.vue')),
  'loyalty_hero': lazySection(() => import('~/components/PageSection/LoyaltyHero.vue')),
  'search_bar': lazySection(() => import('~/components/PageSection/SearchBar.vue')),
  'business_hours': lazySection(() => import('~/components/PageSection/BusinessHours.vue')),
  'location_map': lazySection(() => import('~/components/PageSection/LocationMap.vue')),
  'features_grid': lazySection(() => import('~/components/PageSection/FeaturesGrid.vue')),
  'media_text': lazySection(() => import('~/components/PageSection/MediaText.vue')),
  'image_gallery': lazySection(() => import('~/components/PageSection/ImageGallery.vue')),
  'story_timeline': lazySection(() => import('~/components/PageSection/StoryTimeline.vue')),
  'faq': lazySection(() => import('~/components/PageSection/Faq.vue')),
  // Shop bands. `trust_badges` and `stats_strip` render from their
  // own props; `offers_preview` reads live promotions and renders
  // nothing between campaigns.
  'trust_badges': lazySection(() => import('~/components/PageSection/TrustBadges.vue')),
  'offers_preview': lazySection(() => import('~/components/PageSection/OffersPreview.vue')),
  'stats_strip': lazySection(() => import('~/components/PageSection/StatsStrip.vue')),
  // Reads the store's shipping, payment and return facts; renders nothing
  // when the store has published none.
  'store_assurances': lazySection(() => import('~/components/PageSection/StoreAssurances.vue')),
  'pull_quote': lazySection(() => import('~/components/PageSection/PullQuote.vue')),
  'partner_strip': lazySection(() => import('~/components/PageSection/PartnerStrip.vue')),
  // Elements a merchant composed, with no design of their own.
  'free_section': lazySection(() => import('~/components/PageSection/FreeSection.vue')),
  'contact_panel': lazySection(() => import('~/components/PageSection/ContactPanel.vue')),

  // The pages' anchors (`PAGE_ANCHORS`): the working part of a page, drawn by
  // each design as its page always was. They hydrate with the page, never on
  // sight: a form that waits to be scrolled to does not work.
  'contact_form': eagerSection(() => import('~/components/Storefront/Contact.vue')),
  'contact_form@webside': eagerSection(() => import('~/components/variants/webside/Storefront/Contact.vue')),
  'feedback_form': eagerSection(() => import('~/components/Storefront/Feedback.vue')),
  'feedback_form@webside': eagerSection(() => import('~/components/variants/webside/Storefront/Feedback.vue')),
  'withdrawal_form': eagerSection(() => import('~/components/Storefront/Withdrawal.vue')),
  'withdrawal_form@webside': eagerSection(() => import('~/components/variants/webside/Storefront/Withdrawal.vue')),
  'product_listing': eagerSection(() => import('~/components/Storefront/ProductListing.vue')),
  'product_listing@webside': eagerSection(() => import('~/components/variants/webside/Storefront/ProductListing.vue')),
  'search_results': eagerSection(() => import('~/components/Storefront/Search.vue')),
  'search_results@webside': eagerSection(() => import('~/components/variants/webside/Storefront/Search.vue')),
  // Drawn by the page that holds them, in every design (`providePageDrawing`).
  // An article is drawn among its page's own markup (`useSectionsAroundAnchor`), never through here.
  'article': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'blog_listing': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'blog_category_list': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'blog_author': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'offers_listing': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'gift_card_purchase': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'loyalty_programme': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'content_text': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  // The cart is drawn by its page too, above the sections (`Storefront/SavedCart.vue`).
  'cart_main': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  // The account's pages are drawn by its frame (`Storefront/AccountPage.vue`).
  'account_overview': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'account_page': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  // The sign-in's and the sign-up's by theirs (`Storefront/AuthPage.vue`).
  'auth_form': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  // The checkout's by its own (`Chrome/CheckoutFrame.vue`), the order confirmation by `Storefront/ConfirmationPage.vue`.
  'checkout_main': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'order_confirmation': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'message_result': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'not_found': eagerSection(() => import('~/components/Storefront/SavedPage.vue').then(file => file.PageDrawing)),
  'product_main': eagerSection(() => import('~/components/Storefront/Product/Main.vue')),
  'product_main@webside': eagerSection(() => import('~/components/variants/webside/Storefront/ProductDetail.vue')),

  // The rest of the product page, from the product the page loaded
  // (`useProductPage`), in the file of each design's anchor (it says why).
  // They hydrate with the page: the reviews read the session, and the
  // suggestions wait to be seen by themselves.
  'product_reviews': eagerSection(() => import('~/components/Storefront/Product/Main.vue').then(file => file.ProductReviewsBand)),
  'product_reviews@webside': eagerSection(() => import('~/components/variants/webside/Storefront/ProductDetail.vue').then(file => file.ProductReviewsBand)),
  'product_suggestions': eagerSection(() => import('~/components/Storefront/Product/Main.vue').then(file => file.ProductSuggestionsBand)),
  'product_suggestions@webside': eagerSection(() => import('~/components/variants/webside/Storefront/ProductDetail.vue').then(file => file.ProductSuggestionsBand)),
  // The cart's go with its basket, not with a product, and that file is far too big to load for them.
  'product_suggestions:cart': eagerSection(() => import('~/components/Cart/SuggestionsBand.vue')),
  'product_suggestions:cart@webside': eagerSection(() => import('~/components/variants/webside/Cart/SuggestionsBand.vue')),

  // webside tenant variants — full-page marketing/content sections with
  // no props. Base (non-variant) entries deliberately do NOT exist for
  // these componentTypes: a tenant without a published layout for them
  // renders nothing.
  'about_content@webside': lazySection(() => import('~/components/variants/webside/PageSection/AboutContent.vue')),
  'vision_content@webside': lazySection(() => import('~/components/variants/webside/PageSection/VisionContent.vue')),
  'what_is_microlearning@webside': lazySection(() => import('~/components/variants/webside/PageSection/WhatIsMicrolearning.vue')),
  'why_microlearning@webside': lazySection(() => import('~/components/variants/webside/PageSection/WhyMicrolearning.vue')),
}

/**
 * The element registry: the components of ours that draw an element block
 * (`PageSection/Element`), by its type, and `ui`, which draws every Nuxt UI
 * element (`shared/builder/nuxt-ui`). Every design draws every element, so
 * there are no variants: a design dresses them through its Nuxt UI theme, and
 * a section through the look it gives (`ElementLooks`). Each is its own lazy
 * chunk.
 */
export const elementRegistry: Record<string, Component> & { ui: Component } = {
  ui: defineAsyncComponent(() => import('~/components/PageSection/Element/Ui.vue')),
  button: defineAsyncComponent(() => import('~/components/PageSection/Element/Button.vue')),
  form: defineAsyncComponent(() => import('~/components/PageSection/Element/Form.vue')),
  image: defineAsyncComponent(() => import('~/components/PageSection/Element/Image.vue')),
  text: defineAsyncComponent(() => import('~/components/PageSection/Element/Text.vue')),
  blog_posts: defineAsyncComponent(() => import('~/components/PageSection/Element/BlogPosts.vue')),
  language_select: defineAsyncComponent(() => import('~/components/PageSection/Element/LanguageSelect.vue')),
  page_trail: defineAsyncComponent(() => import('~/components/PageSection/Element/PageTrail.vue')),
  page_contents: defineAsyncComponent(() => import('~/components/PageSection/Element/PageContents.vue')),
  search: defineAsyncComponent(() => import('~/components/PageSection/Element/Search.vue')),
  store_menu: defineAsyncComponent(() => import('~/components/PageSection/Element/StoreMenu.vue')),
}

/**
 * Resolve a section component with the tenant-variant fallback chain:
 * ``<type>@<tenantSchema>`` → ``<type>`` → undefined (skipped by the
 * Renderer), first in the page's own drawing of it, ``<type>:<pageType>``, with the same chain. The section's ``component_type`` stays generic in the
 * layout data — which RENDERING a tenant gets is a presentation
 * concern resolved here at runtime.
 */
export function resolveSectionComponent(
  componentType: string,
  tenantSchema?: string | null,
  pageType?: AnchoredPageType,
) {
  const drawing = (key: string) =>
    (tenantSchema && componentRegistry[`${key}@${tenantSchema}`]) || componentRegistry[key]
  return (pageType && drawing(`${componentType}:${pageType}`)) || drawing(componentType)
}
