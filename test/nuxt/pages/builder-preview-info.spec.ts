import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
// The files the pages are made of, loaded before a test mounts one (`BlogTemplates.spec.ts`).
import '~/components/ErrorScreen.vue'
import '~/components/Storefront/Info.vue'
import '~/components/Storefront/Legal.vue'
import '~/components/Storefront/MessagePage.vue'
import '~/components/Storefront/SavedPage.vue'
import '~/components/variants/webside/ErrorScreen.vue'
import '~/components/variants/webside/Storefront/Info.vue'
import '~/components/variants/webside/Storefront/Legal.vue'
import { makeContentPage } from '~~/test/fixtures/contentPage'
import { failWith } from '~~/test/helpers/api'
import { openShareLink } from '~~/test/helpers/shareLink'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/** A share link of the page of every text, of a message and of the 404 draws the store's real page, in each design. */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)
mockNuxtImport('useRequestApi', () => () => api)
mockNuxtImport('useBuilderSurface', () => () => 'share')
// A test has one document, which the link is opened in (`openShareLink`).
vi.mock('~/middleware/0.share-preview.global', () => ({ default: () => {} }))
const { navigateToMock } = vi.hoisted(() => ({ navigateToMock: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateToMock)

const TOKEN = 'share-token-for-tests-0000'
const STORE_TEXT = 'Κείμενο του συνδέσμου'
const text = { id: 'text', componentType: 'rich_text', props: { content: `<p>${STORE_TEXT}</p>` }, embeddedVideos: [] }
const list = (results: unknown[]) => ({ count: results.length, results })
const FAQ = makeContentPage({ id: 4, slug: 'faq', translations: { el: { title: 'Απορίες', body: '<p>Απαντήσεις.</p>' } } })
const TERMS = makeContentPage({ id: 5, slug: 'terms', translations: { el: { title: 'Όροι χρήσης', body: '<p>Οι όροι.</p>' } } })

function serve(page: string, anchor: string, texts: unknown = list([])) {
  api.routes({
    [`/api/builder/shared/${TOKEN}`]: { pages: { [`template:${page}`]: { sections: [{ id: 'main', componentType: anchor, props: {}, embeddedVideos: [] }, text] } }, navigation: {} },
    '/api/content-pages': texts,
    '/api/content-pages/faq': { page: FAQ },
    '/api/content-pages/terms': { page: TERMS },
    '/api/*': list([]),
  })
}

async function open(page: string) {
  const wrapper = await openShareLink(`/_builder/preview/${TOKEN}/${page}`)
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  clearNuxtData()
  setTenant()
  setTenantFeatures({})
})

describe.each(['default', 'webside', 'ekfyseosfyteias'])('a share link in the design of %s', (schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
  })

  it.each([
    ['a text of the store', 'content-page', 'content_text', FAQ, 'Απορίες', 'Απαντήσεις.'],
    ['a legal text, without a move to its own address', 'content-page', 'content_text', TERMS, 'Όροι χρήσης', 'Οι όροι.'],
    ['a message', 'message', 'message_result', FAQ, 'Επιβεβαίωση εγγραφής', 'Πάτησε το κουμπί'],
    ['the 404', 'not-found', 'not_found', FAQ, schemaName === 'webside' ? '404' : 'Δεν βρήκαμε αυτή τη σελίδα.', ''],
  ])('draws %s with the sections of the link', async (_what, page, anchor, newest, h1, words) => {
    serve(page, anchor, list([newest]))

    const wrapper = await open(page)

    await vi.waitFor(() => expect(wrapper.text()).toContain(STORE_TEXT), 4000)
    expect(wrapper.findAll('h1').map(heading => heading.text())).toEqual([h1])
    expect(wrapper.text()).toContain(words)
    expect(navigateToMock).not.toHaveBeenCalled()
    // The store's frame is around it already.
    expect(wrapper.findAll('main, nav[role="navigation"], footer')).toEqual([])
  })
})

it('says the store has no text, or that they could not be read', async () => {
  serve('content-page', 'content_text')
  expect((await open('content-page')).text()).toContain('Δεν υπάρχει κείμενο για προεπισκόπηση')

  clearNuxtData()
  serve('content-page', 'content_text', failWith(503))
  expect((await open('content-page')).text()).toContain('Το κείμενο για την προεπισκόπηση δεν φορτώθηκε')
})
