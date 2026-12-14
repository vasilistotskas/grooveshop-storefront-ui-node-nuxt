import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { injectHead } from '#imports'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * Each page of a paginated list is its own canonical. The head names the
 * page the list is on from page 2 on (`?page=2`) and nothing else of the
 * query: page 1 is the list's own address, and a visitor's
 * `?utm_source=...` is never indexed. Products, blog categories and blog
 * authors declare their document (`useDocumentLocales`); the blog index
 * declares none, so the i18n head is the one that is pointed at the page.
 * One rule, so every list reads alike.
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

const ORIGIN = 'https://shop.test'
mockNuxtImport('useSiteConfig', () => () => ({ url: ORIGIN, name: 'Shop', description: '' }))
// What the i18n module emits for the route: no query at all, in both locales.
mockNuxtImport('useLocaleHead', () => () => computed(() => {
  const tail = route.path.replace(/^\/en(?=\/|$)/, '')
  const el = `${ORIGIN}${tail}`
  const en = `${ORIGIN}/en${tail}`
  const current = route.path.startsWith('/en') ? en : el
  return {
    link: [
      { key: 'i18n-alt-el', rel: 'alternate', href: el, hreflang: 'el' },
      { key: 'i18n-alt-en', rel: 'alternate', href: en, hreflang: 'en' },
      { key: 'i18n-can', rel: 'canonical', href: current },
    ],
    meta: [{ key: 'i18n-og-url', property: 'og:url', content: current }],
  }
}))

interface Declared { path: string }

/** Mount the head pipeline for `url`, the page declaring `declared` when it has a document, and read what a crawler would. */
async function headAt(url: string, declared?: Declared) {
  const [pathname = '', search = ''] = url.split('?')
  route.path = pathname
  route.query = Object.fromEntries(new URLSearchParams(search))
  const head = injectHead()
  const before = new Set(head.entries.keys())
  const Harness = defineComponent({
    setup() {
      if (declared) {
        // What every declaring page does with the document's URL (`useSeoMeta({ ogUrl })`).
        const { declare, canonicalUrl } = useDocumentLocales()
        declare(['el', 'en'], declared.path)
        useSeoMeta({ ogUrl: () => canonicalUrl.value })
      }
      setupPageHeader()
      return () => h('div')
    },
  })
  const wrapper = await mountSuspended(Harness, { route: false })
  await flushPromises()
  vi.useFakeTimers({ toFake: ['setTimeout'] })
  try {
    head.render()
    vi.runOnlyPendingTimers()
  }
  finally {
    vi.useRealTimers()
  }
  const read = {
    canonicals: [...document.querySelectorAll('link[rel="canonical"]')].map(l => l.getAttribute('href')),
    ogUrls: [...document.querySelectorAll('meta[property="og:url"]')].map(m => m.getAttribute('content')),
    alternates: Object.fromEntries(
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(l => [l.getAttribute('hreflang'), l.getAttribute('href')]),
    ),
  }
  wrapper.unmount()
  for (const key of head.entries.keys()) {
    if (!before.has(key)) head.entries.delete(key)
  }
  return read
}

const LISTS: [string, string, Declared | undefined][] = [
  ['the product category list', '/products/category/4/power-banks', { path: '/products/category/4/power-banks' }],
  ['the blog category list', '/blog/category/3/news', { path: '/blog/category/3/news' }],
  ['the blog author list', '/blog/author/5', { path: '/blog/author/5' }],
  ['the blog index', '/blog', undefined],
  ['the blog categories list', '/blog/categories', undefined],
]

describe.each(LISTS)('the head of %s', (_list, path, declared) => {
  beforeEach(async () => {
    setTenant({ availableLocales: ['el', 'en'] })
    await useNuxtApp().$i18n.setLocale('el')
  })

  it('names page 2 as its own canonical, og:url and hreflang alternates', async () => {
    const head = await headAt(`${path}?page=2`, declared)

    expect(head).toEqual({
      canonicals: [`${ORIGIN}${path}?page=2`],
      ogUrls: [`${ORIGIN}${path}?page=2`],
      alternates: { el: `${ORIGIN}${path}?page=2`, en: `${ORIGIN}/en${path}?page=2` },
    })
  })

  it('names the list itself, with no query, on page 1', async () => {
    const head = await headAt(path, declared)

    expect(head).toEqual({
      canonicals: [`${ORIGIN}${path}`],
      ogUrls: [`${ORIGIN}${path}`],
      alternates: { el: `${ORIGIN}${path}`, en: `${ORIGIN}/en${path}` },
    })
  })

  it('keeps the page and strips every other query parameter', async () => {
    const head = await headAt(`${path}?utm_source=x&page=3&ordering=-price`, declared)

    expect(head.canonicals).toEqual([`${ORIGIN}${path}?page=3`])
    expect(head.ogUrls).toEqual([`${ORIGIN}${path}?page=3`])
  })

  it('strips a tracking parameter from page 1 and a page that is not a page number', async () => {
    expect((await headAt(`${path}?utm_source=x`, declared)).canonicals).toEqual([`${ORIGIN}${path}`])
    expect((await headAt(`${path}?page=1`, declared)).canonicals).toEqual([`${ORIGIN}${path}`])
    expect((await headAt(`${path}?page=abc`, declared)).canonicals).toEqual([`${ORIGIN}${path}`])
  })

  it('names the English page 2 in the English prefix', async () => {
    await useNuxtApp().$i18n.setLocale('en')

    const head = await headAt(`/en${path}?page=2`, declared)

    expect(head.canonicals).toEqual([`${ORIGIN}/en${path}?page=2`])
    expect(head.alternates.el).toBe(`${ORIGIN}${path}?page=2`)
  })
})
