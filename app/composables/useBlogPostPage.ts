/** Another part of the series a post is in, as a link to it needs. */
export interface BlogSeriesPart {
  title: string
  to: string
}

/** Where a post stands in its series, in the page's language. */
export interface BlogSeriesPlace {
  name: string
  position: number
  total: number
  previous?: BlogSeriesPart
  next?: BlogSeriesPart
}

/**
 * Everything a blog post page needs that is not its drawing: the post,
 * its category and author, the 404/503 a missing or failing post
 * becomes, the title, subtitle and sanitised-for-media body, the head
 * (title, description, author, canonical, Open Graph, schema.org with the
 * videos the body shows), the view count, the read event and the related
 * posts. The breadcrumb's schema is each drawing's own, from the trail it
 * draws.
 *
 * Shared by every drawing of the post (`Storefront/BlogPost.vue` and the
 * tenants' own), so the request, its keys and the SEO are decided once.
 * Call it from a body's `<script setup>`, before the first `await`.
 */
export async function useBlogPostPage(options: {
  /**
   * The post: the one the route names (`app/pages/blog/post/[id]/[slug].vue`),
   * or the one a builder preview draws its article templates on
   * (`useBuilderPreviewRecord`). Not a positive integer is a 404.
   */
  postId: number
  /** The article column's width: inline images are requested no wider. */
  articleMaxWidth: number
  /** The element the drawing puts right after the post's text. */
  articleEnd: Readonly<Ref<HTMLElement | null>>
}) {
  const { t, locale } = useI18n({ useScope: 'global' })
  const siteConfig = useSiteConfig()
  const img = useMediaStreamImage()
  const ogImageOf = useOgImage()
  const coverPosition = useBlogCoverPosition()
  // Before the first await, like every composable here: it reads a Pinia
  // store, and after an await the server has lost the injection context
  // Pinia needs. Called below it, the post page answered 500 ("reading
  // '_s'") whenever another request had changed the active Pinia.
  const { transformImages } = useHtmlContent()
  const { declare, canonicalUrl } = useDocumentLocales()
  const { blogPostUrl } = useUrls()
  const localePath = useLocalePath()
  const inPageScope = useSetupScope()
  const { holdWhile } = useRecordingHold()

  const blogPostId = computed(() => (Number.isInteger(options.postId) && options.postId > 0 ? options.postId : null))

  if (!blogPostId.value) {
    throw createError({
      status: 404,
      message: t('error.page.not.found'),
    })
  }

  // Registered before the first await: a lifecycle hook set after one has
  // no component instance to belong to.
  // Track view count using composable (client-side only, fire-and-forget)
  const { trackView } = useViewCount()
  onMounted(() => {
    trackView('blog', blogPostId.value!)
  })
  // The title and category are declared further down: they are read when
  // the event is sent, long after setup.
  useArticleRead({
    articleEnd: options.articleEnd,
    postId: blogPostId,
    post: () => ({ title: blogPostTitle.value, category: blogPostCategoryName.value }),
  })

  // Below-the-fold content, lazy so it never blocks navigation. Started
  // before the first await: it needs only the id, and a request a composable
  // starts after an await has no component instance, so it outlives the page.
  const { data: relatedPosts, status: relatedPostsStatus } = useLazyApi(`/api/blog/posts/${blogPostId.value}/related-posts`, {
    key: `relatedPosts${blogPostId.value}`,
    method: 'GET',
  })

  const blogPostRequest = useApi(
    `/api/blog/posts/${blogPostId.value}`,
    {
      key: `blogPost${blogPostId.value}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        languageCode: locale,
      },
    },
  )
  const { data: blogPost, refresh } = blogPostRequest

  // The post's author as the Person their page names too. Before the
  // await: it reads the i18n and tenant state through the component's
  // injection context, which an await inside a composable loses.
  const authorPersonId = useBlogAuthorPerson(() => blogPost.value?.author)

  const { error: blogPostError } = await blogPostRequest

  if (blogPostError.value || !blogPost.value) {
    // Normalize upstream 5xx to 503 (see products/[id]/[slug].vue):
    // temporary for crawlers + retryable by error.vue's one-shot reload.
    const upstreamStatus = blogPostError.value?.status ?? 404
    throw createError(
      upstreamStatus >= 500
        ? { status: 503, message: t('error.service.unavailable') }
        : {
            status: upstreamStatus,
            message: blogPostError.value?.message || t('error.page.not.found'),
          },
    )
  }

  // Critical data (needed for initial render): the category. The author
  // is the post's own `author`, the same record `/api/blog/authors/{id}`
  // answers with, so it is read from there, not fetched a second time.
  const categoryId = blogPost.value.category.id
  const { data: blogPostCategory } = await inPageScope(() => useApi(`/api/blog/categories/${categoryId}`, {
    key: `blogCategory-${categoryId}`,
    method: 'GET',
    headers: useRequestHeaders(),
    query: {
      languageCode: locale,
    },
    pick: ['id', 'translations'],
  }))

  const blogPostAuthor = computed(() => blogPost.value?.author)

  const blogPostBody = computed(() => {
    const rawBody = extractTranslated(blogPost.value, 'body', locale.value) ?? ''
    return transformImages(rawBody, { maxWidth: options.articleMaxWidth })
  })

  const blogPostTitle = computed(() =>
    extractTranslated(blogPost.value, 'title', locale.value) ?? '',
  )

  // The language the body drawn is written in: an untranslated post shows
  // another one than the page's, and is read aloud in it.
  const blogPostLanguage = computed(() =>
    resolveTranslated(blogPost.value, 'body', locale.value, [useTenantStore().defaultLocale])?.locale
    ?? locale.value,
  )

  const blogPostSubtitle = computed(() =>
    extractTranslated(blogPost.value, 'subtitle', locale.value) ?? '',
  )

  const blogPostSeoKeywords = computed(() =>
    extractTranslated(blogPost.value, 'seoKeywords', locale.value) ?? '',
  )

  const blogPostSeoTitle = computed(() =>
    extractTranslated(blogPost.value, 'seoTitle', locale.value)
    || blogPostTitle.value
    || '',
  )

  // Google appends the site name to a SHORT title and leaves a long one
  // alone — which is exactly why only the three shortest posts were
  // reported as "Page and SERP titles do not match". Mirroring that rule
  // makes the page title agree with the SERP in both directions.
  //
  // A blanket suffix would trade one mismatch for another: 34 of 79 posts
  // would land past the ~60 character display budget (15 already are),
  // where the brand is truncated away again and the extra characters buy
  // nothing. Only append it when it actually fits.
  const TITLE_DISPLAY_BUDGET = 60

  const blogPostDocumentTitle = computed(() => {
    const title = blogPostSeoTitle.value
    const suffix = ` | ${siteConfig.name}`
    return title.length + suffix.length <= TITLE_DISPLAY_BUDGET
      ? `${title}${suffix}`
      : title
  })

  // The operator's own `seo_description` wins untouched. Failing that the
  // subtitle leads — but it is editorial copy written as a strapline, and
  // 63 of the 79 live posts have one under 110 characters, the length
  // every site-audit tool reports as "meta description too short". So a
  // short subtitle is EXTENDED with the article's opening text instead of
  // standing alone: the hand-written words stay, and the snippet fills the
  // space Google is willing to give it.
  //
  // Derived from the BODY, not `contentPreview`: the preview is the first
  // 200 characters of raw HTML, so markup and character references eat an
  // unpredictable share of it and what survives stripping can be almost
  // nothing. `undefined` (not '') as the last resort so the tag is omitted
  // rather than emitted empty — Google cannot fall back to generating a
  // snippet when the attribute is present but blank.
  const blogPostDescription = computed(() => {
    const post = blogPost.value
    const seoDescription = extractTranslated(post, 'seoDescription', locale.value)
    if (seoDescription) return seoDescription

    const bodyText = htmlToPlainText(
      extractTranslated(post, 'body', locale.value) ?? '',
    )
    return composeMetaDescription([blogPostSubtitle.value, bodyText])
  })

  const blogPostCategoryName = computed(() =>
    extractTranslated(blogPostCategory.value, 'name', locale.value) || '',
  )

  // Django counts only the parts this reader may see, so a series with one
  // of them says nothing: there is no other part to go to.
  const seriesPart = (part: BlogPostSeriesPart | null): BlogSeriesPart | undefined => part
    ? {
        title: extractTranslated(part, 'title', locale.value) ?? '',
        to: localePath({ path: blogPostUrl(part.id, part.slug) }),
      }
    : undefined
  const blogPostSeries = computed((): BlogSeriesPlace | undefined => {
    const series = blogPost.value?.series
    if (!series || series.total < 2) return undefined
    return {
      name: extractTranslated(series, 'name', locale.value) ?? '',
      position: series.position,
      total: series.total,
      previous: seriesPart(series.previous),
      next: seriesPart(series.next),
    }
  })

  // An answer cached by the release before this one has no `quiz`; it lives
  // for minutes after a deploy (`BlogPostDetailViewSet`).
  const blogPostQuiz = computed(() =>
    blogQuizItems(blogPost.value?.quiz ?? [], locale.value, useTenantStore().defaultLocale),
  )
  // The quiz tells the reader that the answers are not sent to the store.
  inPageScope(() => holdWhile(() => blogPostQuiz.value.length > 0))

  const blogAuthorFullName = computed(() => {
    const author = blogPostAuthor.value
    if (!author?.user) return ''
    return `${author.user.firstName || ''} ${author.user.lastName || ''}`.trim()
  })

  // The og:image and the Article's images: the cover in the three shapes
  // Google asks for, each an ImageObject the graph names once, each stating
  // the size it is served at. The 16:9 one is also the page's primary image,
  // by reference, not as a second copy. Read from the post as it is now, so a
  // refreshed post never keeps an old cover.
  const coverPath = computed(() => blogPost.value?.mainImagePath)
  const coverSize = computed(() => ({
    width: blogPost.value?.mainImageWidth,
    height: blogPost.value?.mainImageHeight,
  }))
  const ogImage = computed(() => ogImageOf(coverPath.value, coverSize.value, coverPosition.value))
  const coverImageId = (size: { width: number, height: number }) =>
    `${canonicalUrl.value}#/schema/image/cover-${size.width}x${size.height}`
  const [PRIMARY_IMAGE_SIZE] = ARTICLE_IMAGE_SIZES
  const articleImages = ARTICLE_IMAGE_SIZES.map(size => computed(() => {
    const path = coverPath.value
    return path
      ? defineImage({
          '@id': coverImageId(size),
          ...servedCoverSize(coverSize.value, size),
          'url': img(path, {
            ...size,
            fit: 'cover',
            position: coverPosition.value,
            format: 'png',
          }, {
            provider: 'mediaStream',
          }),
        })
      : undefined
  }))

  // The canonical and the hreflang set are built from the post's OWN
  // id+slug, never from route.path: the [slug] segment is decorative (the
  // id resolves the record), so /{id}/anything renders the same page and
  // — self-canonicalising — every variant became its own indexable URL.
  // Declaring the document hands that to setupPageHeader, which names the
  // locale each version really exists in; a page writing its own
  // canonical or hreflang is what pointed every /en/** post at the Greek
  // URL.
  declare(
    translatedLocales(blogPost.value.translations, 'body'),
    blogPostUrl(blogPost.value.id, blogPost.value.slug),
  )

  inPageScope(() => {
    useSeoMeta({
      // '%s' because the brand suffix is applied conditionally above; the
      // global template would append it unconditionally.
      titleTemplate: '%s',
      title: () => blogPostDocumentTitle.value,
      description: () => blogPostDescription.value,
      ogDescription: () => blogPostDescription.value,
      ogImage: () => ogImage.value?.url,
      ogImageWidth: () => ogImage.value?.width,
      ogImageHeight: () => ogImage.value?.height,
      // Only beside the cover: without one the og:image is the store's logo,
      // which app.vue's default alt (the store's name) describes.
      ogImageAlt: () => (ogImage.value ? blogPostTitle.value : undefined),
      ogType: 'article',
      ogUrl: () => canonicalUrl.value,
      twitterCard: 'summary_large_image',
      // The post's author, over the store's `seoAuthor` that
      // setupPageHeader writes on every page; the page's Markdown copy
      // (nuxt-ai-ready) reads its `author` from this tag too.
      author: () => blogAuthorFullName.value || undefined,
    })
  })

  // The videos the article shows, as Django knows them from YouTube, each
  // listed once: only one that plays in the body drawn here is declared, so a
  // video that opens on YouTube (Made For Kids, or not known) is not.
  // A raw node, not `defineVideo`: that one writes "No description" for an
  // empty description and copies the page's cover in as the video's image
  // (nuxt-schema-org's `videoResolver`). The facade stays the only player on
  // the page, so nobody is contacted before the visitor presses it.
  // The body is parsed only for a post Django lists a video of.
  const shownVideoIds = blogPost.value.videos.length
    ? youTubeVideoIds(blogPostBody.value, blogPost.value.embeddedVideos)
    : new Set<string>()
  const videos = blogPost.value.videos
    .filter(video => shownVideoIds.has(video.videoId))
    .map(video => ({
      '@type': 'VideoObject',
      '@id': `${canonicalUrl.value}#/schema/video/${video.videoId}`,
      'name': video.name,
      'description': video.description,
      'thumbnailUrl': video.thumbnailUrl,
      'uploadDate': video.uploadDate,
      'duration': video.duration,
      'embedUrl': video.embedUrl,
    }))

  inPageScope(() => {
    useSchemaOrg([
      ...articleImages,
      ...videos,
      // The post's cover, not the store's logo, which the schema module puts
      // there when the page names nothing.
      defineWebPage(computed(() => ({
        primaryImageOfPage: coverPath.value ? { '@id': coverImageId(PRIMARY_IMAGE_SIZE) } : undefined,
      }))),
      defineArticle(computed(() => ({
        author: { '@id': authorPersonId.value },
        keywords: blogPostSeoKeywords.value ? [blogPostSeoKeywords.value] : undefined,
        headline: blogPostSeoTitle.value,
        description: blogPostDescription.value,
        image: coverPath.value ? ARTICLE_IMAGE_SIZES.map(size => ({ '@id': coverImageId(size) })) : undefined,
        datePublished: blogPost.value?.publishedAt || undefined,
        dateModified: blogPost.value?.updatedAt || undefined,
        articleSection: blogPostCategoryName.value ? [blogPostCategoryName.value] : undefined,
        // What the page says of the series. Its page link stays in
        // `mainEntityOfPage`.
        isPartOf: blogPostSeries.value
          ? { '@type': 'CreativeWorkSeries', 'name': blogPostSeries.value.name }
          : undefined,
        position: blogPostSeries.value?.position,
        video: videos.length ? videos.map(video => ({ '@id': video['@id'] })) : undefined,
      }))),
    ])
    useFaqSchema(extractTranslated(blogPost.value, 'body', locale.value))
  })

  return {
    canonicalUrl,
    blogPostId,
    blogPost,
    refresh,
    blogPostAuthor,
    blogAuthorFullName,
    blogPostCategoryName,
    blogPostTitle,
    blogPostSubtitle,
    blogPostBody,
    blogPostLanguage,
    blogPostSeries,
    blogPostQuiz,
    relatedPosts,
    relatedPostsStatus,
  }
}
