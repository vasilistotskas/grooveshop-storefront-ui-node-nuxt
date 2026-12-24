import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { READ_LIMIT_MS, RENDER_BUDGET_MS } from '../../server/utils/djangoLimits'
import { DESIGNS, browserStoreUpstream } from './store'
import type { Design } from './store'
import { startStorefront } from './storefront'
import type { Storefront } from './storefront'

/**
 * A Django that accepts a read and never answers (storefront #834): it held
 * every page for 63 s, asked four times over.
 */
let sectionsHang: Storefront
let allHangs: Storefront
/** The reads of a page's sections Django got: store, page and language. */
const asked: string[] = []

/** What drawing every page of a test at once may add to the waiting, on a busy runner. */
const DRAWING_MS = 4_000

const SECTIONS = /\/builder\/published\/(.+)$/
const isStoreLookup = (path: string) => path.endsWith('/tenant/resolve')

beforeAll(async () => {
  sectionsHang = await startStorefront({
    upstream: (req, res, url) => {
      const page = url.pathname.match(SECTIONS)?.[1]
      if (!page) return browserStoreUpstream(req, res, url)
      asked.push(`${req.headers['x-forwarded-host']} ${page} ${url.searchParams.get('locale')}`)
    },
  })
  allHangs = await startStorefront({
    upstream: (req, res, url) => {
      if (isStoreLookup(url.pathname)) browserStoreUpstream(req, res, url)
    },
  })
})

afterAll(async () => {
  await sectionsHang?.stop()
  await allHangs?.stop()
})

/** What a visitor of `path` got, and after how long. */
async function visit(storefront: Storefront, design: Design, path: string) {
  const startedAt = Date.now()
  const { statusCode, headers, body } = await storefront.request(design, path)
  return { path, status: statusCode, cache: headers['cache-control'], edge: headers['cloudflare-cdn-cache-control'], form: body.includes('<form'), took: Date.now() - startedAt }
}

const inBothLanguages = (paths: string[]) => paths.flatMap(path => [path, `/en${path === '/' ? '' : path}`])
const WITH_FORM = inBothLanguages(['/contact', '/feedback', '/withdrawal'])
const WITHOUT_FORM = inBothLanguages(['/', '/products'])

describe.each(DESIGNS)('%s, while Django never answers', (design) => {
  it('draws a page without its sections once their time is up, asked for once', async () => {
    const visits = await Promise.all([...WITH_FORM, ...WITHOUT_FORM].map(path => visit(sectionsHang, design, path)))

    for (const { path, status, cache, edge, took } of visits) {
      expect({ path, status, cache, edge }).toEqual({ path, status: 200, cache: 'private, no-store', edge: undefined })
      expect(took, path).toBeLessThan(READ_LIMIT_MS + DRAWING_MS)
    }
    expect(visits.filter(({ form }) => form).map(({ path }) => path)).toEqual(expect.arrayContaining(WITH_FORM))
    const reads = asked.filter(read => read.startsWith(design))
    expect(reads.length).toBeGreaterThanOrEqual(WITH_FORM.length)
    expect(reads.toSorted()).toEqual([...new Set(reads)].toSorted())
  })

  it('answers 503 for a page that is nothing but its sections', async () => {
    const visits = await Promise.all(inBothLanguages(['/about', '/our-story']).map(path => visit(sectionsHang, design, path)))

    for (const { path, status, took } of visits) {
      expect({ path, status }).toEqual({ path, status: 503 })
      expect(took, path).toBeGreaterThanOrEqual(READ_LIMIT_MS)
      expect(took, path).toBeLessThan(READ_LIMIT_MS + DRAWING_MS)
    }
  })

  it('answers every page in its time when no read is answered', async () => {
    const paths = inBothLanguages(['/', '/products', '/products/1/product', '/blog', '/blog/post/1/post', '/withdrawal', '/privacy-policy', '/cart', '/account/login'])
    const visits = await Promise.all(paths.map(path => visit(allHangs, design, path)))

    for (const { path, status, cache, took } of visits) {
      expect([200, 503], path).toContain(status)
      expect(cache, path).toBe('private, no-store')
      expect(took, path).toBeLessThan(RENDER_BUDGET_MS + DRAWING_MS)
    }
    expect(visits.find(({ path }) => path === '/withdrawal')).toMatchObject({ status: 200, form: true })
  })
})
