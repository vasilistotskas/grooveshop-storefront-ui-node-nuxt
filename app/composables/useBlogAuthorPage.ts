/**
 * Everything a blog author page needs that is not its drawing: the author
 * (404 when there is none), their posts a page at a time in the URL's
 * ordering, the figures, the bio, the avatar, the pagination and ordering
 * controls, and the head (title, description, canonical, Open Graph,
 * schema.org Person).
 *
 * Shared by every drawing of the page (`Storefront/BlogAuthor.vue` and
 * the tenants' own). The document title's wording stays in each page's
 * own messages: `documentTitle` turns the author's name into it. Call it
 * from a body's `<script setup>`, before the first `await`.
 */
export async function useBlogAuthorPage(options: {
  /** The author: the one the route names, or the one a builder preview draws the page on. */
  authorId: string
  documentTitle: (name: string) => string
}) {
  const { locale, t } = useI18n({ useScope: 'global' })
  const route = useRoute()
  const img = useMediaStreamImage()
  const ogImageOf = useOgImage()
  const tenantStore = useTenantStore()
  const { blogAuthorUrl } = useUrls()
  const { sanitizeVisibleArticle } = useHtmlContent()
  const { declare, canonicalUrl } = useDocumentLocales()
  const inPageScope = useSetupScope()

  const paginationType = PaginationTypeEnum.PAGE_NUMBER
  const { authorId } = options

  // The author-posts endpoint reuses the AUTHOR filterset's ordering
  // allow-list (id / createdAt / updatedAt / user_* / website), so the
  // post-specific keys the blog list offers would 400 here. Only
  // createdAt is exposed, which is the one that makes sense anyway.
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

  // Started before the author is awaited: the posts need only the route,
  // and after an await a composable has no component instance, so a request
  // started there is never torn down with the page and a later mount reads
  // its stale query.
  const { data: posts, status: postStatus } = useLazyApi(
    `/api/blog/authors/${authorId}/posts`,
    {
      key: `blogAuthorPosts${authorId}`,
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

  const authorRequest = useApi(
    `/api/blog/authors/${authorId}`,
    {
      key: `blogAuthor${authorId}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
    },
  )
  const author = authorRequest.data

  // The bio is rich text (a Django `RichTextField`, like a post body):
  // sanitised for the page, reduced to plain text for meta and schema.org.
  const authorBio = computed(() => extractTranslated(author.value, 'bio', locale.value) ?? '')
  const authorBioHtml = computed(() => sanitizeVisibleArticle(authorBio.value, author.value?.embeddedVideos ?? []))
  // From the stored text: the drawn one adds a line under a video.
  const authorBioText = computed(() => htmlToPlainText(authorBio.value))

  // The author as the Person every one of their posts names. Before the
  // await: it reads the i18n and tenant state through the component's
  // injection context, which an await inside a composable loses.
  useBlogAuthorPerson(author, { description: authorBioText })

  const { error } = await authorRequest

  if (error.value || !author.value) {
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

  const authorName = computed(() => {
    const user = author.value?.user
    if (!user) return ''
    return `${user.firstName || ''} ${user.lastName || ''}`.trim()
  })

  // `undefined`, never '': an empty value still emits
  // `<meta name="description" content>`, which is strictly worse than no
  // tag at all — Google cannot fall back to generating a snippet. Same
  // reasoning as the blog category page.
  const metaDescription = computed(
    () => authorBioText.value || undefined,
  )

  const totalPosts = computed(() => author.value?.numberOfPosts || 0)
  const totalLikes = computed(() => author.value?.totalLikesReceived || 0)

  const avatarSrc = computed(() => {
    const path = author.value?.user?.mainImagePath
    if (!path) return undefined
    return img(path, { width: 192, height: 192, fit: 'cover' }, {
      provider: 'mediaStream',
    })
  })

  const pagination = computed(() => {
    if (!posts.value?.count) return
    return usePagination<BlogPost>(posts.value)
  })

  const orderingOptions = computed(() => useOrdering(entityOrdering.value))

  const ogImage = computed(() => {
    const user = author.value?.user
    return ogImageOf(user?.mainImagePath, { width: user?.mainImageWidth, height: user?.mainImageHeight })
  })

  // No decorative [slug] segment here, unlike the category and product
  // routes. BlogAuthor genuinely has no slug — not on the model, not in
  // the payload — and deriving one from a Greek display name would put
  // the canonical URL at the mercy of a client-side transliteration that
  // can drift between renders. The id resolves the record; that is the
  // whole URL.
  // The author page reads the same in every language the store serves (the
  // name is not translated), so it declares them all and the tenant's own
  // locales decide which are advertised.
  declare(tenantStore.availableLocales, blogAuthorUrl(author.value.id))

  const documentTitle = computed(() =>
    authorName.value ? options.documentTitle(authorName.value) : '',
  )

  inPageScope(() => {
    useSeoMeta({
      title: () => documentTitle.value,
      ogUrl: () => canonicalUrl.value,
      description: () => metaDescription.value,
      ogDescription: () => metaDescription.value,
      ogImage: () => ogImage.value?.url,
      ogImageWidth: () => ogImage.value?.width,
      ogImageHeight: () => ogImage.value?.height,
      // Only beside the author's own picture: without one the og:image is
      // the store's logo, which app.vue's default alt describes.
      ogImageAlt: () => (ogImage.value ? authorName.value : undefined),
    })

    useHead({
      title: documentTitle,
    })
  })

  return {
    author,
    posts,
    postStatus,
    authorName,
    authorBioHtml,
    totalPosts,
    totalLikes,
    avatarSrc,
    pagination,
    ordering,
    orderingOptions,
    paginationType,
  }
}
