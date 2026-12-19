/**
 * The post a builder preview draws a template every blog post draws on
 * (`builderDocumentOnBlogPosts`): the store's newest published post, as its
 * blog lists it. The editor's canvas loads its page (`blogPostPath`), and a
 * share link draws it with the store's post body, so the template's
 * sections show where a visitor sees them.
 *
 * `post` is `null` while it loads, when the list cannot be read and for a
 * store without a published post; `failed` tells the read that failed (an
 * outage, a timeout, a store with the blog switched off, which Django
 * answers 404) from the empty list, so the preview says which it met and
 * offers `refresh` for a failure. With `enabled` false nothing is asked.
 * `loaded` settles once the request has (a page that renders the post on
 * the server awaits it).
 */
export function useBuilderPreviewPost(enabled: MaybeRefOrGetter<boolean>) {
  const request = useApi('/api/blog/posts', {
    key: 'builder-preview-post',
    query: { paginationType: 'pageNumber', pageSize: 1, ordering: '-publishedAt' },
    enabled,
  })
  return {
    post: computed(() => request.data.value?.results[0] ?? null),
    status: request.status,
    failed: computed(() => request.status.value === 'error'),
    refresh: () => request.refresh(),
    loaded: Promise.resolve(request).then(() => undefined),
  }
}
