/**
 * The storefront body that draws each page type of the storefront's own
 * routes (`STATIC_LAYOUT_ROUTES`), so a share-preview link shows a page in
 * the very component the store serves it with, in the store's design. Both
 * article templates are drawn by the blog post body, on a post of the store
 * (`useBuilderPreviewRecord`). The map must cover every static page type.
 */
const SHARE_BODIES = {
  'home': 'home',
  'products': 'products',
  'products-category': 'products-category',
  'product': 'product',
  'search': 'search',
  'blog': 'blog',
  'blog-category': 'blog-category',
  'blog-categories': 'blog-categories',
  'blog-author': 'blog-author',
  'blog-post': 'blog-post',
  'blog-post-middle': 'blog-post',
  'contact': 'template-page',
  'feedback': 'template-page',
  'withdrawal': 'template-page',
  'about': 'brand-page',
  'vision': 'brand-page',
  'what-is-microlearning': 'brand-page',
  'why-microlearning': 'brand-page',
} as const satisfies Record<StaticLayoutPageType, PageKey>

/**
 * The body a share link draws the page `page` with, and the props it takes:
 * the page type's own body, or the custom page body for a page the store
 * made.
 */
export function builderShareBody(page: string): { key: PageKey, props: Record<string, string> } {
  if (!isStaticLayoutPageType(page)) return { key: 'custom-page', props: { slug: page } }
  const key = SHARE_BODIES[page]
  return { key, props: key === 'brand-page' || key === 'template-page' ? { pageType: page } : {} }
}
