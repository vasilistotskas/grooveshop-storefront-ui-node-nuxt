type SharedPageType = Exclude<StaticLayoutPageType, PrivatePageKey>
const isSharedPageType = (page: string): page is SharedPageType => isStaticLayoutPageType(page) && !isPrivatePageKey(page)

/**
 * The storefront body that draws each page type of the storefront's own
 * routes (`STATIC_LAYOUT_ROUTES`), so a share-preview link shows a page in
 * the very component the store serves it with, in the store's design. Both
 * article templates are drawn by the blog post body, on a post of the store
 * (`useBuilderPreviewRecord`). A message is shown as the newsletter's: its
 * button sends the link's own token, which is no subscription's, so Django
 * changes nothing and the page says the link is not valid. A text of the store
 * that has a legal page is shown by that page's body. The map must cover every static page type but
 * the private ones (`PRIVATE_PAGES`), which no link shows (`pages/_builder-preview/[token].vue`).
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
  'offers': 'offers',
  'gift-cards': 'gift-cards',
  'loyalty-program': 'loyalty-program',
  'content-page': 'info',
  'message': 'message-page',
  'not-found': 'error',
  'contact': 'template-page',
  'feedback': 'template-page',
  'withdrawal': 'template-page',
  'about': 'brand-page',
  'vision': 'brand-page',
  'what-is-microlearning': 'brand-page',
  'why-microlearning': 'brand-page',
} as const satisfies Record<SharedPageType, PageKey>

/** The props a body takes for the record it draws. */
const RECORD_PROPS: Readonly<Record<LayoutRecordKind, (record: BuilderPreviewRecord) => Record<string, string | number>>> = {
  product: ({ id }) => ({ productId: String(id) }),
  category: ({ id }) => ({ categoryId: String(id) }),
  blogPost: ({ id }) => ({ postId: id }),
  blogCategory: ({ id }) => ({ categoryId: String(id) }),
  blogAuthor: ({ id }) => ({ authorId: String(id) }),
  contentPage: ({ slug }) => ({ slug }),
}

/**
 * The body a share link draws the page `page` with, and the props it takes:
 * the page type's own body, or the custom page body for a page the store
 * made. `record` is the one the template of a record is shown on.
 */
export function builderShareBody(page: string, record?: BuilderPreviewRecord | null): { key: PageKey, props: Record<string, unknown> } {
  if (!isSharedPageType(page)) return { key: 'custom-page', props: { slug: page } }
  const key = SHARE_BODIES[page]
  switch (key) {
    case 'brand-page':
    case 'template-page': return { key, props: { pageType: page } }
    case 'message-page': return { key, props: { message: 'newsletter-confirm' satisfies MessagePageKey } }
    case 'error': return { key, props: { error: { status: 404 }, bare: true } }
  }
  const kind = layoutRecordKind(page)
  if (!kind || !record) return { key, props: {} }
  const legal = kind === 'contentPage' ? legalRouteNameOf(record.slug) : undefined
  return legal ? { key: 'legal', props: { route: legal } } : { key, props: RECORD_PROPS[kind](record) }
}
