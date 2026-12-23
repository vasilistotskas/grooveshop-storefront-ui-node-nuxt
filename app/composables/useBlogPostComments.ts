import * as z from 'zod'

/**
 * A post's comment section, apart from its drawing: the first page of
 * approved top-level comments (none asked for when the store has comments
 * off), the next pages on demand, their like state, and the add-a-comment
 * form. Shared by every drawing of the section (`Blog/Post/Comments` and
 * the tenants' own); each passes its own `t`, so the words stay in its own
 * messages.
 *
 * The list is derived from the request's data, never copied by a watcher: a
 * server render runs no watcher after the request resolves, so a copy left
 * the article's HTML with the empty state in place of its comments.
 *
 * Everything that belongs to the component (watchers, `onMounted`, the
 * request) is registered before the one `await`, at the end: after an
 * await a composable has no component instance.
 */
export async function useBlogPostComments(options: {
  blogPostId: Ref<string>
  paginationType: Ref<PaginationType>
  pageSize: Ref<number>
  t: ReturnType<typeof useI18n>['t']
  onReplyAdd: (comment: BlogComment) => void
}) {
  const { blogPostId, paginationType, pageSize, t } = options

  // One gate here covers the whole comments surface under every post, and
  // the request below: a store without comments is not asked for any.
  const blogCommentsEnabled = useStoreFeature('blogComments')

  const { locale } = useI18n({ useScope: 'global' })
  const toast = useToast()
  const { notify } = useApiError()
  const route = useRoute()
  // Guest until mounted: the page is cached and sent anonymously, and this
  // section hydrates lazily, after the session has arrived.
  const { loggedIn, user } = useSessionAfterHydration()
  const { loadLikedComments } = useUserStore()
  const cursorState = useState<CursorState>('cursor-state')

  const cursor = computed(
    () => cursorState.value[PaginationCursorStateEnum.BLOG_POST_COMMENTS],
  )

  const isOpen = ref(false)
  // The comments of the pages the request has left behind (a next page read,
  // a refetch): the list is every page seen, the current one included, and
  // the current one is the request's own data, so a server render has it.
  const earlierComments = ref<BlogComment[]>([])
  const isLoadingMore = ref(false)

  const request = useApi(
    `/api/blog/posts/${blogPostId.value}/comments`,
    {
      key: `comments${blogPostId.value}`,
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        cursor: cursor,
        parent_Isnull: true,
        paginationType: paginationType,
        pageSize: pageSize,
        languageCode: locale,
        approved: true,
      },
      // Off, the comments are gone: none fetched, so none reach the page
      // payload behind the hidden section (Django answers 404 too). Not
      // `immediate`, which skips only the first fetch: a change to the
      // query's refs (the locale, the cursor) still refetched.
      enabled: blogCommentsEnabled,
    },
  )
  const { data: comments, status, refresh } = request

  const pagination = computed(() => {
    if (!comments.value?.count) return
    return usePagination<BlogComment>(comments.value)
  })

  /** Every comment seen, once each (the newest read of one wins), newest first. */
  const allComments = computed(() => {
    const byId = new Map<number, BlogComment>()
    for (const comment of [...(comments.value?.results ?? []), ...earlierComments.value]) {
      if (!byId.has(comment.id)) byId.set(comment.id, comment)
    }
    return [...byId.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  })

  const isLoading = computed(() => status.value === 'pending')
  const hasComments = computed(() => allComments.value.length > 0)
  const showCommentsList = computed(() => !isLoading.value && hasComments.value)
  const showEmptyState = computed(() => !isLoading.value && !hasComments.value)

  const hasNextPage = computed(() => {
    return comments.value?.links?.next && !isLoading.value
  })

  const showLoadMoreButton = computed(() => {
    return hasNextPage.value && hasComments.value
  })

  const loadMoreComments = async () => {
    if (!hasNextPage.value || isLoadingMore.value) return

    const nextUrl = comments.value?.links?.next
    if (!nextUrl) return

    isLoadingMore.value = true

    try {
      // `nextUrl` is an absolute Django URL (DRF's build_absolute_uri()) — only
      // its pagination query params are reusable; the request itself must go
      // through the Nuxt proxy route, never straight to Django.
      const query = Object.fromEntries(new URL(nextUrl).searchParams)
      const response = await $api<PaginatedBlogCommentList>(
        `/api/blog/posts/${blogPostId.value}/comments`,
        { query },
      )

      if (response?.results?.length) {
        // The page that was current is kept by the `comments` watcher, and
        // the `commentIds` watcher loads this page's like state.
        comments.value = response
      }
    }
    catch (error) {
      log.error({ action: 'comments:loadMore', error })
      notify('blog-comments:load', error, { title: t('load.error') })
    }
    finally {
      isLoadingMore.value = false
    }
  }

  const commentIds = computed(() => {
    if (!comments.value) return []
    return comments.value?.results?.map(comment => comment.id) || []
  })

  // Load the like state of every page of comments as it arrives — the first
  // one, a loaded next page, a refetch — and when the session arrives after
  // setup on a cached page (`useSessionAfterHydration` holds `loggedIn` false
  // until mounted, so this runs once on a signed-in load too).
  watch(
    [commentIds, loggedIn],
    ([ids, signedIn], [, wasSignedIn]) => {
      if (!signedIn) return
      const toLoad = wasSignedIn ? ids : allComments.value.map(comment => comment.id)
      void loadLikedComments(toLoad)
    },
    { immediate: import.meta.client },
  )

  const onReplyAdd = async (data: BlogComment) => {
    options.onReplyAdd(data)
  }

  const addCommentFormSchema: DynamicFormSchema = {
    fields: [
      {
        label: '',
        id: `content-${blogPostId.value}`,
        name: 'content',
        as: 'textarea',
        rules: z.string({
          error: issue => issue.input === undefined ? t('validation.required') : undefined,
        }).max(1000),
        autocomplete: 'on',
        condition: null,
        disabledCondition: null,
        readonly: false,
        required: true,
        placeholder: t('reply.placeholder'),
        type: 'text',
        ui: {
          root: 'w-full',
        },
      },
    ],
  }

  async function onAddCommentSubmit(values: Record<string, any>) {
    try {
      const created = await $api('/api/blog/comments', {
        method: 'POST',
        body: {
          post: Number(blogPostId.value),
          user: Number(user?.value?.id),
          translations: {
            [locale.value]: {
              content: values.content,
            },
          },
        },
      })
      options.onReplyAdd(created)
      toast.add({
        title: t(created.approved ? 'add.success' : 'add.pending'),
        color: 'success',
      })
    }
    catch (error) {
      log.error({ action: 'comments:add', error })
      notify('blog-comments:add', error, { title: t('add.error') })
      return
    }
    // A refetch never rejects: `useApi` keeps its error in `error`.
    await refresh()
  }

  const scrollToComments = () => {
    if (window.location.hash === `#${BLOG_POST_COMMENTS_ID}`) {
      nextTick(() => {
        const commentsElement = document.getElementById(BLOG_POST_COMMENTS_ID)
        if (commentsElement) {
          commentsElement.scrollIntoView({ behavior: 'smooth' })
        }
      })
    }
  }

  // `enabled` blocks these refreshes too while the store has comments off.
  watch(
    () => cursorState.value[PaginationCursorStateEnum.BLOG_POST_COMMENTS],
    async () => {
      await refresh()
    },
  )

  // A page the request moves on from stays in the list. Only a browser sees
  // the data change, so nothing here is needed to draw the first page.
  watch(comments, (_, previous) => {
    if (previous?.results?.length) earlierComments.value = [...previous.results, ...earlierComments.value]
  })

  watch(
    () => route.query.comment_page,
    async () => {
      await refresh()
    },
  )

  onMounted(() => {
    scrollToComments()
  })

  await request

  return {
    blogCommentsEnabled,
    loggedIn,
    isOpen,
    allComments,
    isLoading,
    isLoadingMore,
    pagination,
    showCommentsList,
    showEmptyState,
    showLoadMoreButton,
    loadMoreComments,
    onReplyAdd,
    addCommentFormSchema,
    onAddCommentSubmit,
  }
}
