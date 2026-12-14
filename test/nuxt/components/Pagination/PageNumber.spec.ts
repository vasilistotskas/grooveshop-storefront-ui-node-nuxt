import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { injectHead } from '#imports'
import PageNumber from '~/components/Pagination/PageNumber.vue'
import WebsidePageNumber from '~/components/variants/webside/Pagination/PageNumber.vue'
import { trees } from '~~/test/helpers/trees'

/**
 * A list's page numbers are real links: the HTML a crawler reads holds an
 * `<a href>` to every page it shows, not a button that navigates from a
 * watcher. Page 1 is the list's own address, so it carries no `?page`.
 */
const route = vi.hoisted(() => ({ path: '', query: {} as Record<string, string> }))
mockNuxtImport('useRoute', () => () => ({
  params: {},
  query: route.query,
  path: route.path,
  fullPath: route.path,
  name: '',
  hash: '',
  matched: [],
  meta: {},
}))

async function hrefsOf(component: unknown, props: { count: number, pageSize: number, page: number }) {
  const wrapper = await mountSuspended(component as typeof PageNumber, { props, route: false })
  await flushPromises()
  const hrefs = wrapper.findAll('a').map(a => a.attributes('href'))
  wrapper.unmount()
  return hrefs
}

describe.each(trees(PageNumber, WebsidePageNumber))('page numbers ($tree tree)', ({ C }) => {
  beforeEach(() => {
    route.path = '/blog'
    route.query = {}
  })

  it('links page 2 from page 1 with ?page=2, and page 1 without any', async () => {
    const hrefs = await hrefsOf(C, { count: 50, pageSize: 10, page: 1 })

    expect(hrefs).toContain('/blog?page=2')
    expect(hrefs).toContain('/blog')
    expect(hrefs.filter(href => href?.includes('page=1'))).toEqual([])
  })

  it('links page 1 from page 3 without ?page', async () => {
    route.query = { page: '3' }

    const hrefs = await hrefsOf(C, { count: 50, pageSize: 10, page: 3 })

    expect(hrefs).toContain('/blog')
    expect(hrefs).toContain('/blog?page=2')
    expect(hrefs).toContain('/blog?page=4')
  })

  it('keeps the other query parameters of the list in every link', async () => {
    route.query = { ordering: '-published_at', category: '3', page: '2' }

    const hrefs = await hrefsOf(C, { count: 50, pageSize: 10, page: 2 })

    expect(hrefs).toContain('/blog?ordering=-published_at&category=3&page=3')
    expect(hrefs).toContain('/blog?ordering=-published_at&category=3')
  })

  it('draws nothing for a single page', async () => {
    const wrapper = await mountSuspended(C, { props: { count: 8, pageSize: 10, page: 1 }, route: false })
    await flushPromises()

    expect(wrapper.find('[data-slot="root"]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('names the neighbouring pages in the head, page 1 without ?page', async () => {
    route.query = { page: '2' }
    const head = injectHead()
    const before = new Set(head.entries.keys())

    const wrapper = await mountSuspended(C, { props: { count: 50, pageSize: 10, page: 2 }, route: false })
    await flushPromises()
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    try {
      head.render()
      vi.runOnlyPendingTimers()
    }
    finally {
      vi.useRealTimers()
    }
    const links = [...document.querySelectorAll('link[rel="prev"], link[rel="next"]')]
      .map(link => ({ rel: link.getAttribute('rel'), href: link.getAttribute('href') }))
    wrapper.unmount()
    for (const key of head.entries.keys()) {
      if (!before.has(key)) head.entries.delete(key)
    }

    expect(links).toEqual([
      { rel: 'prev', href: '/blog' },
      { rel: 'next', href: '/blog?page=3' },
    ])
  })
})
