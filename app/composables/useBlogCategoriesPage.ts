/**
 * One page of the blog's categories, for the categories index
 * (`Blog/Categories/List.vue` and the tenants' own drawing of it): the page
 * in the URL, a page of the drawing's size, in the page's language.
 *
 * Shared so the request, its key and the refresh on a URL change are
 * decided once. Call it from a `<script setup>`, with the page size the
 * drawing lays out.
 */
export async function useBlogCategoriesPage(options: {
  paginationType: MaybeRefOrGetter<PaginationType>
  pageSize: MaybeRefOrGetter<number>
}) {
  const { locale } = useNuxtApp().$i18n

  const page = useListPage()
  const pageSize = computed(() => toValue(options.pageSize))
  const paginationType = computed(() => toValue(options.paginationType))

  const request = useApi(
    '/api/blog/categories',
    {
      method: 'GET',
      headers: useRequestHeaders(),
      query: {
        page,
        pageSize,
        paginationType,
        languageCode: locale,
      },
    },
  )

  const { data: categories, status } = await request

  const pagination = computed(() => {
    if (!categories.value?.count) return
    return usePagination<BlogCategory>(categories.value)
  })

  return { categories, status, pagination }
}
