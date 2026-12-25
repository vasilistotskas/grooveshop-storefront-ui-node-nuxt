/** What the preview reads of a record: its id, its slug where its address has one, and its name in each language where it has one. */
interface PreviewRow {
  id: number
  slug?: string
  translations?: Record<string, { name?: string }>
}

/** A record a template is previewed on: its id, the address and the slug of its page (empty where the address has none), and its name in the page's language. */
export interface BuilderPreviewRecord {
  id: number
  slug: string
  path: string
  name: string
}

/** How the newest record of each kind is found, and where its page is. */
const PREVIEW_RECORDS: Readonly<Record<LayoutRecordKind, {
  list: string
  query: Readonly<Record<string, string | boolean>>
  path: (row: PreviewRow) => string
}>> = {
  product: { list: '/api/products', query: { ordering: '-createdAt' }, path: ({ id, slug = '' }) => productPath(id, slug) },
  // One with products: an empty category's page shows nothing of what the template holds.
  category: { list: '/api/products/categories', query: { ordering: '-createdAt', hasProducts: true }, path: ({ id, slug = '' }) => categoryPath(id, slug) },
  blogPost: { list: '/api/blog/posts', query: { ordering: '-publishedAt' }, path: ({ id, slug = '' }) => blogPostPath(id, slug) },
  blogCategory: { list: '/api/blog/categories', query: { ordering: '-createdAt', hasPosts: true }, path: ({ id, slug = '' }) => blogCategoryPath(id, slug) },
  blogAuthor: { list: '/api/blog/authors', query: { ordering: '-createdAt', hasPosts: true }, path: ({ id }) => blogAuthorPath(id) },
  contentPage: { list: '/api/content-pages', query: { ordering: '-createdAt' }, path: ({ slug = '' }) => contentPagePath(slug) },
}

/**
 * What a preview of the search page searches for: the first word of a
 * product's name long enough to search by, so the results hold that product
 * and those like it.
 */
export const builderPreviewWord = (name: string): string =>
  name.split(/\s+/).find(word => word.length > 2) ?? name.trim()

/**
 * The record a builder preview draws a template on that the page of every
 * record of a kind draws (`builderDocumentRecord`): the store's newest, as its
 * own list has it. The editor's canvas loads its page (`path`), and a share
 * link draws it with the store's body for it (`id`), so the template's
 * sections show where a visitor sees them. `name` is the record's in `language`,
 * the page's own unless the caller draws the preview in another (the canvas).
 *
 * `record` is `null` while it loads, when the list cannot be read and for a
 * store without one; `status` tells them apart (`error` for an outage, a
 * timeout or a store with the feature switched off, which the store answers
 * 404; `success` for the list read, empty or not), so the preview says which
 * it met, and offers `refresh` for a failure. Without a `kind` nothing is
 * asked. `loaded` settles once the request has (a page that renders the
 * record on the server awaits it).
 */
export function useBuilderPreviewRecord(
  kind: MaybeRefOrGetter<LayoutRecordKind | undefined>,
  language: MaybeRefOrGetter<string> = useI18n({ useScope: 'global' }).locale,
) {
  const source = computed(() => {
    const wanted = toValue(kind)
    return wanted && PREVIEW_RECORDS[wanted]
  })
  const request = useApi<{ results: PreviewRow[] }>(() => source.value?.list ?? '', {
    key: () => `builder-preview-record-${toValue(kind) ?? 'none'}`,
    query: computed(() => ({ paginationType: 'pageNumber', pageSize: 1, ...source.value?.query })),
    enabled: () => source.value !== undefined,
  })
  return {
    record: computed<BuilderPreviewRecord | null>(() => {
      const row = request.data.value?.results[0]
      return row && source.value ? { id: row.id, slug: row.slug ?? '', path: source.value.path(row), name: extractTranslated(row.translations && { translations: row.translations }, 'name', toValue(language)) ?? '' } : null
    }),
    status: request.status,
    refresh: () => request.refresh(),
    loaded: Promise.resolve(request).then(() => undefined),
  }
}
