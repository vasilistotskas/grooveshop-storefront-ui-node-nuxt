import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent } from 'vue'
import { failWith } from '~~/test/helpers/api'

/** The record a template is previewed on: the newest of its kind the store shows, asked of the list a visitor's page reads. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

async function use(kind: LayoutRecordKind | undefined) {
  let found!: ReturnType<typeof useBuilderPreviewRecord>
  await mountSuspended(defineComponent({
    setup() {
      found = useBuilderPreviewRecord(kind)
      return () => null
    },
  }), { route: false })
  await flushPromises()
  return found
}

beforeEach(() => {
  clearNuxtData()
})

describe('builderPreviewWord', () => {
  it.each([
    ['Φορτιστής USB-C 65W', 'Φορτιστής'],
    ['Το μεγάλο βιβλίο', 'μεγάλο'],
    ['  A4 ', 'A4'],
    ['', ''],
  ])('of %j is %j', (name, word) => {
    expect(builderPreviewWord(name)).toBe(word)
  })
})

describe('useBuilderPreviewRecord', () => {
  it.each([
    ['product', '/api/products', { ordering: '-createdAt' }, '/products/12/phone'],
    ['category', '/api/products/categories', { ordering: '-createdAt', hasProducts: true }, '/products/category/12/phone'],
    ['blogPost', '/api/blog/posts', { ordering: '-publishedAt' }, '/blog/post/12/phone'],
    ['blogCategory', '/api/blog/categories', { ordering: '-createdAt', hasPosts: true }, '/blog/category/12/phone'],
    ['blogAuthor', '/api/blog/authors', { ordering: '-createdAt', hasPosts: true }, '/blog/author/12'],
    ['contentPage', '/api/content-pages', { ordering: '-createdAt' }, '/info/phone'],
  ] as const)('finds the newest %s', async (kind, list, query, path) => {
    api.routes({ [list]: { count: 1, results: [{ id: 12, slug: 'phone', translations: { el: { name: 'Τηλέφωνο' }, en: { name: 'Phone' } } }] } })

    const { record, status } = await use(kind)

    expect(api.callsTo(list)[0]!.options.query).toEqual({ paginationType: 'pageNumber', pageSize: 1, ...query })
    expect(record.value).toEqual({ id: 12, slug: 'phone', path, name: 'Τηλέφωνο' })
    expect(status.value).toBe('success')
  })

  it('tells a store without one from a list that cannot be read, which can be asked again', async () => {
    api.routes({ '/api/products': { count: 0, results: [] } })
    const empty = await use('product')
    expect([empty.record.value, empty.status.value]).toEqual([null, 'success'])

    clearNuxtData()
    api.routes({ '/api/products': failWith(503) })
    const failed = await use('product')
    expect([failed.record.value, failed.status.value]).toEqual([null, 'error'])

    api.routes({ '/api/products': { count: 1, results: [{ id: 3, slug: 'lamp' }] } })
    await failed.refresh()
    expect(failed.record.value).toEqual({ id: 3, slug: 'lamp', path: '/products/3/lamp', name: '' })
  })

  it('asks nothing for a page of its own', async () => {
    api.routes({})

    const { record, status } = await use(undefined)

    expect([record.value, status.value]).toEqual([null, 'idle'])
    expect(api.mock.calls).toEqual([])
  })
})
