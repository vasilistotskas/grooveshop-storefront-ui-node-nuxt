import type { AsyncComponentLoader } from 'vue'
import { defineAsyncComponent, hydrateOnIdle, hydrateOnVisible } from 'vue'

/**
 * Page-builder section registry.
 *
 * Keys are Django ``ComponentType`` values, optionally suffixed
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
const eagerSection = (loader: AsyncComponentLoader) => defineAsyncComponent(loader)
const lazySection = (loader: AsyncComponentLoader) => defineAsyncComponent({
  loader,
  hydrate: hydrateOnVisible({ rootMargin: '250px' }),
})
const idleSection = (loader: AsyncComponentLoader) => defineAsyncComponent({
  loader,
  hydrate: hydrateOnIdle(),
})

export const componentRegistry: Record<string, ReturnType<typeof defineAsyncComponent>> = {
  'hero_banner': eagerSection(() => import('~/components/PageSection/HeroBanner.vue')),
  'hero_carousel': eagerSection(() => import('~/components/PageSection/HeroCarousel.vue')),
  'hero_showcase': eagerSection(() => import('~/components/PageSection/HeroShowcase.vue')),
  'products_slider': lazySection(() => import('~/components/PageSection/ProductsSlider.vue')),
  'products_grid': lazySection(() => import('~/components/PageSection/ProductsGrid.vue')),
  'featured_products': lazySection(() => import('~/components/PageSection/ProductsGrid.vue')),
  'product_categories': lazySection(() => import('~/components/PageSection/ProductCategories.vue')),
  'blog_categories': lazySection(() => import('~/components/PageSection/BlogCategories.vue')),
  'blog_posts_carousel': lazySection(() => import('~/components/PageSection/BlogPostsCarousel.vue')),
  // One band, two section types. On a page of stacked bands a grid of
  // posts and a list of posts are the same thing drawn from the same
  // query — they differ only in how many the operator asks for, which
  // each type spells with its own prop name. The paginated list belongs
  // to `/blog`, where the route query it reads actually means something.
  'blog_posts_grid': lazySection(() => import('~/components/PageSection/BlogPosts.vue')),
  'blog_posts_list': lazySection(() => import('~/components/PageSection/BlogPosts.vue')),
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

  // «Εκ φύσεως Φυτειάς» tenant variants — the redesign's bands: the layout
  // DATA stays portable and only the presentation is per-tenant. Which
  // presentation a section gets is chosen from its own props (see each
  // component's header).
  'hero_banner@ekfyseosfyteias': eagerSection(() => import('~/components/PageSection/variants/ekfyseosfyteias/Hero.vue')),
  'features_grid@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/FeaturesGrid.vue')),
  'media_text@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/MediaText.vue')),
  'story_timeline@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/StoryTimeline.vue')),
  'blog_posts_grid@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/BlogPosts.vue')),
  'blog_posts_list@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/BlogPosts.vue')),
  'image_gallery@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/ImageGallery.vue')),
  'cta_banner@ekfyseosfyteias': lazySection(() => import('~/components/PageSection/variants/ekfyseosfyteias/CtaBanner.vue')),

  // webside tenant variants — full-page marketing/content sections with
  // no props. Base (non-variant) entries deliberately do NOT exist for
  // these componentTypes: a tenant without a published layout for them
  // renders nothing.
  'about_content@webside': lazySection(() => import('~/components/variants/webside/PageSection/AboutContent.vue')),
  'vision_content@webside': lazySection(() => import('~/components/variants/webside/PageSection/VisionContent.vue')),
  'what_is_microlearning@webside': lazySection(() => import('~/components/variants/webside/PageSection/WhatIsMicrolearning.vue')),
  'why_microlearning@webside': lazySection(() => import('~/components/variants/webside/PageSection/WhyMicrolearning.vue')),

  // webside's own designs of base sections. The base entries above are the
  // platform default; webside draws these instead, in its own look. A design
  // owns its look, not its behaviour: what a section does follows the
  // platform, so a fix lands in both entries — see
  // app/components/variants/webside/ and `.claude/rules/ui-and-pages.md`.
  'blog_categories@webside': lazySection(() => import('~/components/variants/webside/PageSection/BlogCategories.vue')),
  'hero_carousel@webside': eagerSection(() => import('~/components/variants/webside/PageSection/HeroCarousel.vue')),
  'recently_viewed@webside': idleSection(() => import('~/components/variants/webside/PageSection/RecentlyViewed.vue')),
  'blog_posts_list@webside': lazySection(() => import('~/components/variants/webside/PageSection/BlogPostsList.vue')),
  'products_slider@webside': lazySection(() => import('~/components/variants/webside/PageSection/ProductsSliderBand.vue')),
  'products_grid@webside': lazySection(() => import('~/components/variants/webside/PageSection/ProductsGridBand.vue')),
  'featured_products@webside': lazySection(() => import('~/components/variants/webside/PageSection/ProductsGridBand.vue')),
}

/**
 * The element registry: the component that draws each element block
 * (`scripts/builder/elements.ts`), by the block's type. Every design draws
 * every element, so there are no variants: a design dresses one through the
 * look its section gives it (`PageSection/Element`). Each is its own lazy
 * chunk and reads its part through its `use<Type>Element` composable.
 */
export const elementRegistry: Record<ElementType, ReturnType<typeof defineAsyncComponent>> = {
  badge: defineAsyncComponent(() => import('~/components/PageSection/Element/Badge.vue')),
  separator: defineAsyncComponent(() => import('~/components/PageSection/Element/Separator.vue')),
  alert: defineAsyncComponent(() => import('~/components/PageSection/Element/Alert.vue')),
  avatar: defineAsyncComponent(() => import('~/components/PageSection/Element/Avatar.vue')),
  button: defineAsyncComponent(() => import('~/components/PageSection/Element/Button.vue')),
  image: defineAsyncComponent(() => import('~/components/PageSection/Element/Image.vue')),
}

/**
 * Resolve a section component with the tenant-variant fallback chain:
 * ``<type>@<tenantSchema>`` → ``<type>`` → undefined (skipped by the
 * Renderer). The section's ``component_type`` stays generic in the
 * layout data — which RENDERING a tenant gets is a presentation
 * concern resolved here at runtime.
 */
export function resolveSectionComponent(
  componentType: string,
  tenantSchema?: string | null,
) {
  return (
    (tenantSchema && componentRegistry[`${componentType}@${tenantSchema}`])
    || componentRegistry[componentType]
  )
}
