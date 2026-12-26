import { describe, expect, it, vi } from 'vitest'
import handler from '~~/server/api/builder/navigation.get'
import { moveBuilderEpoch } from '~~/server/utils/builderDocumentPurge'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { backend, cacheOptionsOf, callRoute, createTestEvent, jsonResponse, log } from '~~/test/helpers/nitro'

/**
 * The chrome's menus. They need the menu blocks, which the unit project's
 * fixture set does not have, so the REAL blocks stand in for `#builder-blocks`
 * (the way `builderSeeds.spec.ts` reads them).
 */
vi.mock('#builder-blocks', async () => ({
  default: (await import('~~/test/helpers/realBlocks')).realBlocks,
}))

const route = '/api/builder/navigation'
const API = 'http://backend.test/api/v1'

interface TestNode { type: string, settings: Record<string, unknown>, blocks?: Record<string, TestNode>, blockOrder?: string[] }
const node = (type: string, settings: Record<string, unknown>, children: Record<string, TestNode> = {}): TestNode => ({
  type: `${type}@1`,
  settings,
  ...(Object.keys(children).length > 0 && { blocks: children, blockOrder: Object.keys(children) }),
})
const group = (key: string, section: TestNode) => ({ key: `group:${key}`, version: 1, sections: { menu: section }, order: ['menu'] })

const HEADER = group('header', node('header_menu', {}, {
  products: node('nav_link', { label: 'Προϊόντα', route: '/products' }),
  about: node('nav_link', { label: 'Σχετικά', page: 'about' }),
  terms: node('nav_link', { label: 'Όροι', contentPage: 'terms' }),
}))
const FOOTER = group('footer', node('footer_menu', {}, {
  company: node('footer_column', { label: 'Εταιρεία' }, { about: node('nav_link', { label: 'Σχετικά', page: 'about' }) }),
  shop: node('footer_column', { label: 'Κατάστημα' }, { all: node('nav_link', { label: 'Όλα', route: '/products' }) }),
}))

function serve(options: { groups?: Record<string, unknown>, pages?: string[], contentPages?: string[] | 'down', slugs?: Record<string, Record<string, string>>, whileReadingSlugs?: () => Promise<void> } = {}) {
  const { groups = { header: HEADER, footer: FOOTER }, pages = ['about'], contentPages = ['terms'], slugs = {}, whileReadingSlugs } = options
  backend.reply(async ({ path }) => {
    if (path.endsWith('/builder/link-targets')) {
      await whileReadingSlugs?.()
      return slugs
    }
    if (path.endsWith('/builder/published')) {
      return { release: 4, embeddedVideos: [], locale: 'el', theme: null, groups, pages: pages.map(key => ({ key, kind: 'template', updatedAt: '2026-11-01T10:00:00Z' })) }
    }
    if (path.endsWith('/content-page')) {
      return contentPages === 'down'
        ? jsonResponse({ detail: 'down' }, 503)
        : { results: contentPages.map(slug => ({ slug, translatedLocales: ['el'] })) }
    }
    throw new Error(`unexpected backend request: ${path}`)
  })
}

/** The store the request is for, as `0.tenant.ts` leaves it: its features decide which pages a menu may link to. */
const STORE = validTenantConfig('shop.test', { features: { ...validTenantConfig('shop.test').features, blog: true } })

const get = (locale = 'el', tenant: unknown = STORE) => callRoute(handler, { route, context: { locale, tenant }, headers: { 'x-forwarded-host': 'evil.example' } })

describe('GET /api/builder/navigation', () => {
  it('answers the release menus as the links and columns the chrome reads', async () => {
    serve()

    const response = await get()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      header: [
        { nodeId: 'products', label: 'Προϊόντα', to: '/products' },
        { nodeId: 'about', label: 'Σχετικά', to: '/about' },
        { nodeId: 'terms', label: 'Όροι', to: '/terms-of-use' },
      ],
      footer: [
        { nodeId: 'company', label: 'Εταιρεία', children: [{ nodeId: 'about', label: 'Σχετικά', to: '/about' }] },
        { nodeId: 'shop', label: 'Κατάστημα', children: [{ nodeId: 'all', label: 'Όλα', to: '/products' }] },
      ],
      nodes: { header: 'menu', footer: 'menu' },
    })
  })

  it('brings the drawing of a link\'s icon the app does not hold, and takes a name that does not exist off its link', async () => {
    serve({ groups: { header: group('header', node('header_menu', {}, {
      products: { type: 'nav_link@3', settings: { label: 'Προϊόντα', to: { route: '/products' }, icon: 'i-lucide-cake' } },
      contact: { type: 'nav_link@3', settings: { label: 'Επικοινωνία', to: { route: '/contact' }, icon: 'i-lucide-no-such-icon' } },
    })) } })

    const { body } = await get()

    expect(body.header).toEqual([
      { nodeId: 'products', label: 'Προϊόντα', to: '/products', icon: 'i-lucide-cake' },
      { nodeId: 'contact', label: 'Επικοινωνία', to: '/contact' },
    ])
    expect(body.icons).toEqual({ 'lucide:cake': { body: expect.stringContaining('<'), width: 24, height: 24 } })
  })

  it('asks as the store, in the page locale, and reads the published content pages of the store', async () => {
    serve()

    await get('en')

    const published = backend.requests.find(request => request.path === `${API}/builder/published`)!
    expect(published.query).toEqual({ locale: 'en' })
    expect(published.headers.get('x-forwarded-host')).toBe('shop.test')
    expect(backend.requests.some(request => request.path === `${API}/content-page`)).toBe(true)
  })

  it('hides a link to a page or content page the release does not have, and a footer column left empty', async () => {
    serve({ pages: [], contentPages: [] })

    const { body } = await get()

    expect(body.header).toEqual([{ nodeId: 'products', label: 'Προϊόντα', to: '/products' }])
    expect(body.footer).toEqual([{ nodeId: 'shop', label: 'Κατάστημα', place: 1, children: [{ nodeId: 'all', label: 'Όλα', to: '/products' }] }])
  })

  it('draws no link whose label shows no word in the language asked for, and keeps it in the one that has it', async () => {
    const BLANKS: Record<string, string> = { terms: ' ', privacy: '\u00A0', cookies: '\u200B' }
    const footer = (locale: string) => group('footer', node('footer_menu', {}, {
      company: node('footer_column', { label: 'Εταιρεία' }, {
        ...Object.fromEntries(Object.entries(BLANKS).map(([slug, blank]) => [slug, node('nav_link', { label: locale === 'en' ? blank : slug, contentPage: slug })])),
        all: node('nav_link', { label: 'All', route: '/products' }),
      }),
    }))
    backend.reply(({ path, query }) => path.endsWith('/builder/published')
      ? { release: 4, embeddedVideos: [], locale: query.locale, theme: null, groups: { footer: footer(String(query.locale)) }, pages: [] }
      : { results: Object.keys(BLANKS).map(slug => ({ slug, translatedLocales: ['el', 'en'] })) })
    const linked = async (locale: string) => (await get(locale)).body.footer[0].children.map(({ to }: { to: string }) => to)

    expect(await linked('el')).toEqual(['/terms-of-use', '/privacy-policy', '/cookies-policy', '/products'])
    expect(await linked('en')).toEqual(['/products'])
  })

  describe('the store\'s own sections around the footer', () => {
    const words = (text: string, children: Record<string, TestNode> = {}) => node('free_section', { heading: text }, children)
    const around = (sections: Record<string, TestNode>, order = Object.keys(sections)) => ({ footer: { key: 'group:footer', version: 1, sections, order } })
    const MENU = FOOTER.sections.menu!

    it('come above and below it, in their order, as a page\'s sections do', async () => {
      serve({ groups: around({ one: words('Ένα'), two: words('Δύο'), menu: MENU, three: words('Τρία') }) })

      const { body, headers } = await get()

      expect(body.footerAbove.map(({ id, componentType, props }: { id: string, componentType: string, props: { heading: string } }) => [id, componentType, props.heading])).toEqual([['one', 'free_section', 'Ένα'], ['two', 'free_section', 'Δύο']])
      expect(body.footerBelow.map(({ id }: { id: string }) => id)).toEqual(['three'])
      expect(body.footer).toHaveLength(2)
      expect(headers.get('cache-control')).not.toBe('no-store')
    })

    it('come around the header in the same way, beside the footer\'s own', async () => {
      const header = { ...HEADER.sections.menu!, settings: { scrollsAway: true } }
      serve({ groups: {
        header: { key: 'group:header', version: 1, sections: { top: words('Πάνω'), menu: header, under: words('Κάτω') }, order: ['top', 'menu', 'under'] },
        ...around({ menu: MENU, three: words('Τρία') }),
      } })

      const { body } = await get()
      const ids = (sections: { id: string }[]) => sections.map(({ id }) => id)

      expect([ids(body.headerAbove), ids(body.headerBelow), ids(body.footerBelow)]).toEqual([['top'], ['under'], ['three']])
      expect(body).not.toHaveProperty('footerAbove')
      expect(body.headerSettings).toEqual({ scrollsAway: true })
      expect(body.header).toHaveLength(3)
    })

    it.each(['header', 'footer'] as const)('hand a form around the %s the published document of that group, which its answers name, and no other section', async (name) => {
      const asks = words('Γράψτε μας', { form: node('form', { name: 'Ερώτηση', purpose: 'Για να απαντήσουμε.' }, { email: node('input', { label: 'Email' }) }) })
      const menus = { header: HEADER.sections.menu!, footer: MENU }
      const groups = Object.fromEntries((['header', 'footer'] as const).map((key, at) => {
        const sections: Record<string, TestNode> = { [`${key}-plain`]: words('Ένα'), menu: menus[key], ...(key === name && { asks }) }
        return [key, { key: `group:${key}`, version: 4 + at, sections, order: Object.keys(sections) }]
      }))
      serve({ groups })

      const { body } = await get()

      const drawn = [body.headerAbove, body.headerBelow, body.footerAbove, body.footerBelow].flatMap(sections => sections ?? [])
      expect(drawn).toHaveLength(3)
      expect(drawn.filter(({ formSource }) => formSource).map(({ id, formSource }) => [id, formSource])).toEqual([['asks', { document: `group:${name}`, version: name === 'header' ? 4 : 5 }]])
    })

    it.each(['header', 'footer'] as const)('mark no page trail around the %s, so each page keeps its own at the top', async (name) => {
      const sections = { crumbs: words('Πού είστε', { trail: node('page_trail', {}) }), menu: { header: HEADER.sections.menu!, footer: MENU }[name] }
      serve({ groups: { [name]: { key: `group:${name}`, version: 1, sections, order: Object.keys(sections) } } })

      const { body } = await get()

      const [drawn] = body[`${name}Above`]
      expect(drawn.props.elements).toEqual([expect.objectContaining({ type: 'page_trail', part: expect.not.objectContaining({ placed: true }) })])
    })

    it('are above a footer the document has lost', async () => {
      serve({ groups: around({ one: words('Ένα') }) })

      const { body } = await get()

      expect(body.footerAbove).toHaveLength(1)
      expect(body).not.toHaveProperty('footerBelow')
      expect(body).not.toHaveProperty('footer')
    })

    it('leaves out a section the footer does not take, or that this build cannot draw', async () => {
      serve({ groups: around({ hero: node('rich_text', { content: '<p>Όχι εδώ</p>' }), newer: { type: 'free_section@99', settings: {} }, menu: MENU }) })

      const { body } = await get()

      expect(body).not.toHaveProperty('footerAbove')
      expect(body.footer).toHaveLength(2)
    })

    it('answers a store with links alone as before: no key more, no read more', async () => {
      serve()

      const { body } = await get()

      expect(Object.keys(body).sort()).toEqual(['footer', 'header', 'nodes'])
      expect(new Set(backend.requests.map(({ path }) => path.replace(/^.*\/api\/v1/, '')))).toEqual(new Set(['/builder/published', '/content-page']))
    })

    it('hand the videos of the release to a section, so a player in it can play', async () => {
      const videos = [{ videoId: 'AAAAAAAAAAA', madeForKids: false }]
      backend.reply(({ path }) => path.endsWith('/builder/published')
        ? { release: 4, embeddedVideos: videos, locale: 'el', theme: null, groups: around({ one: words('Ένα'), menu: MENU }), pages: [{ key: 'template:about', kind: 'template', updatedAt: '2026-11-01T10:00:00Z' }] }
        : { results: [] })

      const { body } = await get()

      expect(body.footerAbove[0].embeddedVideos).toEqual(videos)
    })

    // A button to a product is asked for by the section alone: no menu link names one.
    it('are left out, and the menus still answered, when a read only they need fails', async () => {
      const sections = around({ one: words('Ένα', { buy: node('button', { label: 'Δες το', to: { ref: { kind: 'product', id: 7 } } }) }), menu: MENU })
      backend.reply(({ path }) => {
        if (path.endsWith('/builder/link-targets')) return jsonResponse({ detail: 'down' }, 503)
        if (path.endsWith('/builder/published')) return { release: 4, embeddedVideos: [], locale: 'el', theme: null, groups: { header: HEADER, ...sections }, pages: [] }
        return { results: [] }
      })

      const { status, body, headers } = await get()

      expect(status).toBe(200)
      expect(body.header).toEqual([{ nodeId: 'products', label: 'Προϊόντα', to: '/products' }])
      expect(body.footer.map(({ nodeId }: { nodeId: string }) => nodeId)).toEqual(['shop'])
      expect(body).not.toHaveProperty('footerAbove')
      expect(body.readFailed).toBe(true)
      expect(headers.get('cache-control')).toBe('no-store')
      expect(log.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ action: 'builder:group-sections', group: 'footer' }))
    })

    it('is kept in no cache without the posts one of them shows', async () => {
      serve({ groups: around({ news: words('Νέα', { posts: node('blog_posts', { posts: { mode: 'filter', ordering: 'newest', limit: 3 } }) }), menu: MENU }) })

      const { body, headers } = await get()

      expect(body.readFailed).toBe(true)
      expect(headers.get('cache-control')).toBe('no-store')
    })
  })

  describe('a link to a record', () => {
    const records = group('header', node('header_menu', {}, {
      product: { type: 'nav_link@3', settings: { label: 'Powerbank', to: { ref: { kind: 'product', id: 2 } } } },
      category: { type: 'nav_link@3', settings: { label: 'Κατηγορία', to: { ref: { kind: 'category', id: 3 } } } },
      gone: { type: 'nav_link@3', settings: { label: 'Gone', to: { ref: { kind: 'product', id: 99 } } } },
    }))

    it('gives it the address the record has now, and hides one the store no longer has', async () => {
      serve({ groups: { header: records }, slugs: { product: { 2: 'mini-powerbank' }, category: { 3: 'powerbank' } } })

      const { body } = await get()

      expect(body.header).toEqual([
        { nodeId: 'product', label: 'Powerbank', to: '/products/2/mini-powerbank' },
        { nodeId: 'category', label: 'Κατηγορία', to: '/products/category/3/powerbank' },
      ])
    })

    it('asks Django for the slugs in one call, and reads the release only for links that name a page', async () => {
      serve({ groups: { header: records }, slugs: { product: { 2: 'mini-powerbank' } } })

      await get()

      expect(backend.requests.filter(request => request.path.endsWith('/builder/link-targets')).map(request => request.query)).toEqual([{ product: '2,99', category: '3' }])
      expect(backend.requests.some(request => request.path === `${API}/content-page`)).toBe(false)
    })

    // The purge Django sends when a linked product changes drops the slugs,
    // moves the builder epoch, then the menus: a render that read the slugs
    // before that must not be stored.
    it('is answered no-store when a builder purge landed while it was read, so the old slug is not stored', async () => {
      serve({ groups: { header: records }, slugs: { product: { 2: 'old-slug' } }, whileReadingSlugs: () => moveBuilderEpoch('shop.test') })

      const response = await get()

      expect(response.headers.get('cache-control')).toBe('no-store')
    })

    it('is answered as a cached route answers when no purge landed', async () => {
      serve({ groups: { header: records }, slugs: { product: { 2: 'mini-powerbank' } } })

      expect((await get()).headers.get('cache-control')).not.toBe('no-store')
    })

    it('fails instead of answering a menu without them when the slugs cannot be read', async () => {
      backend.reply(({ path }) => path.endsWith('/builder/link-targets')
        ? jsonResponse({ detail: 'down' }, 503)
        : { release: 4, embeddedVideos: [], locale: 'el', theme: null, groups: { header: records }, pages: [] })

      expect((await get()).status).toBeGreaterThanOrEqual(500)
    })
  })

  it('hides a link to a page a switched-off feature takes away, whatever the release says, and a column left empty', async () => {
    serve({ groups: { header: group('header', node('header_menu', {}, {
      blog: node('nav_link', { label: 'Blog', route: '/blog' }),
      contact: node('nav_link', { label: 'Επικοινωνία', route: '/contact' }),
    })), footer: group('footer', node('footer_menu', {}, {
      news: node('footer_column', { label: 'Νέα' }, { blog: node('nav_link', { label: 'Blog', route: '/blog' }) }),
    })) } })

    const { body } = await get('el', validTenantConfig('shop.test', { features: { ...STORE.features, blog: false } }))

    expect(body.header).toEqual([{ nodeId: 'contact', label: 'Επικοινωνία', to: '/contact' }])
    expect(body.footer).toEqual([])
  })

  it('has no key for a menu the store has not built, which the chrome reads as its built-in menu', async () => {
    serve({ groups: { header: HEADER } })

    const { body } = await get()

    expect(Object.keys(body).filter(key => key !== 'nodes')).toEqual(['header'])
    expect(body.nodes).toEqual({ header: 'menu' })
  })

  it('answers an empty object for a release with no menu at all', async () => {
    serve({ groups: {} })

    expect((await get()).body).toEqual({})
  })

  it('leaves out a menu it cannot use and warns, instead of failing the chrome', async () => {
    serve({ groups: { header: group('header', node('no_such_menu', {})) } })

    const response = await get()

    expect(response.status).toBe(200)
    expect(response.body).toEqual({})
    expect(log.warn).toHaveBeenCalledWith(expect.objectContaining({ tag: 'builder', reason: 'unknown_type' }))
  })

  it('fails instead of answering a menu that would hide the wrong links, when the content pages cannot be read', async () => {
    serve({ contentPages: 'down' })

    const response = await get()

    expect(response.status).toBeGreaterThanOrEqual(500)
  })

  it('lets a release read that fails through', async () => {
    backend.reply(jsonResponse({ detail: 'Internal server error.' }, 500))

    expect((await get()).status).toBeGreaterThanOrEqual(500)
  })

  describe('its cache', () => {
    it('is the handler named builderChrome, which the purge after a release names in Django', () => {
      expect(cacheOptionsOf(handler).name).toBe('builderChrome')
    })

    it('keys on the store, the language and the epoch', () => {
      const options = cacheOptionsOf(handler)
      const key = (host: string, locale: string) => options.getKey!(createTestEvent({ host, context: { locale } }))

      expect(key('a.test', 'el')).not.toBe(key('b.test', 'el'))
      expect(key('a.test', 'el')).not.toBe(key('a.test', 'en'))
    })
  })
})
