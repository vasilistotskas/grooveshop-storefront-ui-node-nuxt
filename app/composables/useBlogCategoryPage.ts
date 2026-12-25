/**
 * Everything a blog category page needs that is not its drawing: the
 * category (404 when there is none), its posts a page at a time in the
 * URL's ordering, the pagination and ordering controls, and the head
 * (title, description, canonical, Open Graph).
 *
 * Shared by every drawing of the page (`Storefront/BlogCategory.vue` and
 * the tenants' own), so the requests, their keys, the SEO, the store's
 * own text above and below the posts and the structured data
 * (`CollectionPage`, the page's posts as an `ItemList`, the questions of
 * that text) are decided once; each design adds the `BreadcrumbList` of
 * the trail it draws. The document title's wording stays in each page's
 * own messages: `documentTitle` turns the category's name into it, unless
 * the store wrote the category's own SEO title. Call it from a body's
 * `<script setup>`, before the first `await`.
 */
export async function useBlogCategoryPage(options: {
  /** The category: the one the route names, or the one a builder preview draws the page on. */
  categoryId: string
  documentTitle: (name: string) => string
}) {
  const { locale, t } = useI18n({ useScope: 'global' })
  const route = useRoute()
  const ogImageOf = useOgImage()
  const { declare, canonicalUrl } = useDocumentLocales()
  const { sanitizeVisibleArticle } = useHtmlContent()
  const localePath = useLocalePath()
  const baseUrl = useSiteConfig().url
  const inPageScope = useSetupScope()

  const paginationType = PaginationTypeEnum.PAGE_NUMBER
  const { categoryId } = options

  const defaultOrdering = '-createdAt'
  const ordering = computed(() => route.query.ordering || defaultOrdering)
  const page = useListPage(computed(() => ordering.value !== defaultOrdering))
  const pageSize = ref(15)
  const entityOrdering = ref<EntityOrdering<any>>([
    {
      value: 'createdAt',
      label: t('ordering.created_at'),
      options: ['ascending', 'descending'],
    },
  ])

  // Started before the category is awaited: the posts need only the route,
  // and after an await a composable has no component instance, so a request
  // started there is never torn down with the page and a later mount reads
  // its stale query.
  const {
    data: posts,
    status: postStatus,
  } = useLazyApi(
    `/api/blog/categories/${categoryId}/posts`,
    {
      key: `blogCategoryPosts${categoryId}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        pageSize: pageSize,
        page: page,
        ordering: ordering,
        paginationType: paginationType,
        languageCode: locale,
      },
    },
  )

  const { data: category, status: categoryStatus, error } = await useApi(
    `/api/blog/categories/${categoryId}`,
    {
      key: `blogCategory${categoryId}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
    },
  )

  if (error.value || !category.value) {
    // Normalize upstream 5xx to 503 (see products/[id]/[slug].vue):
    // temporary for crawlers + retryable by error.vue's one-shot reload. A
    // 404 here would also be taken for a page that is gone, and redirected.
    const upstreamStatus = error.value?.status ?? 404
    throw createError(
      upstreamStatus >= 500
        ? { status: 503, message: t('error.service.unavailable') }
        : { status: 404, message: t('error.page.not.found') },
    )
  }

  const categoryTitle = computed(() => {
    return extractTranslated(category?.value, 'name', locale.value) || ''
  })

  // `undefined`, never '': an empty value still emits
  // `<meta name="description" content>`, which is strictly worse than no
  // tag at all — Google cannot fall back to generating a snippet, and
  // Ahrefs reports it as "Meta description tag missing or empty".
  // Omitting it lets the site-level description apply instead.
  // The store's own SEO description wins over the category's description.
  const categoryDescription = computed(() => {
    return extractTranslated(category?.value, 'seoDescription', locale.value)
      || extractTranslated(category?.value, 'description', locale.value)
      || undefined
  })

  const totalPosts = computed(() => category.value?.postCount || 0)

  const pagination = computed(() => {
    if (!posts.value?.count) return
    return usePagination<BlogPost>(posts.value)
  })

  const orderingOptions = computed(() => {
    return useOrdering(entityOrdering.value)
  })

  const ogImage = computed(() => ogImageOf(category.value?.mainImagePath, {
    width: category.value?.mainImageWidth,
    height: category.value?.mainImageHeight,
  }))

  // The canonical and the hreflang set are built from the entity's OWN
  // id+slug, never from route.path: the [slug] segment is decorative (the
  // id resolves the record), so /{id}/anything renders the same page and —
  // self-canonicalising — every variant became its own indexable URL.
  // Declaring the document (useDocumentLocales) hands that to
  // setupPageHeader, which names the locale each version really exists in;
  // a page writing its own canonical or hreflang is what pointed every
  // /en/** page at the Greek URL.
  declare(
    translatedLocales(category.value?.translations, 'name'),
    `/blog/category/${category.value?.id}/${category.value?.slug}`,
  )

  // The store's own SEO title when it wrote one. Otherwise the name with a
  // qualifier: a bare category name ("PC", "AI") is a 2-3 character title
  // that tells a searcher nothing about the page. The name still drives
  // the H1 and breadcrumb; only the document title changes.
  const categoryDocumentTitle = computed(() => {
    const seoTitle = extractTranslated(category.value, 'seoTitle', locale.value)
    if (seoTitle) return seoTitle
    return categoryTitle.value ? options.documentTitle(categoryTitle.value) : ''
  })

  inPageScope(() => {
    useSeoMeta({
      title: () => categoryDocumentTitle.value,
      ogUrl: () => canonicalUrl.value,
      description: () => categoryDescription.value,
      ogDescription: () => categoryDescription.value,
      ogImage: () => ogImage.value?.url,
      ogImageWidth: () => ogImage.value?.width,
      ogImageHeight: () => ogImage.value?.height,
      // Only beside the category's own picture: without one the og:image is
      // the store's logo, which app.vue's default alt describes.
      ogImageAlt: () => (ogImage.value ? categoryTitle.value : undefined),
    })

    useHead({
      title: categoryDocumentTitle,
    })
  })

  // The store's own text above and below the posts, as the rich text it
  // wrote (Django's detail read alone carries it, not the category lists).
  const categoryIntro = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category.value, 'introText', locale.value), category.value?.embeddedVideos ?? []),
  )
  const categoryFooter = computed(() =>
    sanitizeVisibleArticle(extractTranslated(category.value, 'footerText', locale.value), category.value?.embeddedVideos ?? []),
  )

  // A collection of posts, the ones on this page in order, each at its
  // address in the page's language. Positions continue from the page's
  // offset. `itemListElement` is object-typed, so the node is one computed
  // (see useProductsPage).
  inPageScope(() => {
    useSchemaOrg([
      defineWebPage({ '@type': 'CollectionPage' }),
      defineItemList(computed(() => ({
        name: categoryTitle.value,
        itemListElement: (posts.value?.results ?? []).map((post, index) => ({
          '@type': 'ListItem' as const,
          'position': (page.value - 1) * pageSize.value + index + 1,
          'url': `${baseUrl}${localePath({ path: blogPostPath(post.id, post.slug) })}`,
          'name': extractTranslated(post, 'title', locale.value) ?? '',
        })),
      }))),
    ])
    // From the stored texts: the drawn ones add a line under a video.
    useFaqSchema(`${extractTranslated(category.value, 'introText', locale.value) ?? ''}${extractTranslated(category.value, 'footerText', locale.value) ?? ''}`)
  })

  return {
    canonicalUrl,
    categoryStatus,
    posts,
    postStatus,
    categoryTitle,
    categoryIntro,
    categoryFooter,
    totalPosts,
    pagination,
    ordering,
    orderingOptions,
    paginationType,
  }
}
