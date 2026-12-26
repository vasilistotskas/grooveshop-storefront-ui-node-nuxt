import { describe, expect, it } from 'vitest'
import { buildBlockCatalogue } from '~~/server/utils/builderCatalogue'
import { parseDocument } from '~~/shared/builder/document'
import { resolveLinks } from '~~/shared/builder/links'
import { navigationItems } from '~~/shared/builder/navigation'
import type { BuilderDocument, LinkTargets } from '~~/shared/types/builder'
import { blockedFeaturePaths } from '~~/shared/utils/gatedRoutes'
import { validTenantConfig } from '~~/test/fixtures/tenantConfig'
import { realBlocks } from '~~/test/helpers/realBlocks'

/**
 * The menus a group document gives the chrome. The shape is what `useNavigation`
 * reads; a link `resolveLinks` has taken out (a page that is not in the current
 * release, a record the store no longer has, a page a switched-off feature
 * takes away) is HIDDEN when the menu renders (the document keeps it), and a
 * footer column left with no visible link goes too. The older nodes of the
 * menus (`nav_link@1`) come up to the current block through `parseDocument`.
 */
const definitions = realBlocks
const registry = new Map(definitions.map(block => [block.type, block]))

const store = validTenantConfig('shop.test')
const everything: LinkTargets = {
  slugs: { product: new Map([[2, 'mini-powerbank']]), category: new Map([[3, 'powerbank']]), blogPost: new Map(), blogCategory: new Map() },
  published: { pages: new Set(['about']), contentPages: new Set(['terms', 'privacy', 'faq']) },
  blocked: blockedFeaturePaths({ features: { ...store.features, blog: true, catalogue: true } }),
}
const nothing: LinkTargets = {
  slugs: { product: new Map(), category: new Map(), blogPost: new Map(), blogCategory: new Map() },
  published: { pages: new Set(), contentPages: new Set() },
  blocked: everything.blocked,
}

/** The menus of a group document as the route answers them: its links resolved against `targets`. */
const menus = (document: BuilderDocument, targets: LinkTargets) => navigationItems(resolveLinks(document, targets, registry), registry)

interface TestNode { type: string, settings: Record<string, unknown>, blocks?: Record<string, TestNode>, blockOrder?: string[] }
const node = (type: string, settings: Record<string, unknown>, children: Record<string, TestNode> = {}): TestNode => ({
  type: `${type}@1`,
  settings,
  ...(Object.keys(children).length > 0 && { blocks: children, blockOrder: Object.keys(children) }),
})
/** A group document holding one menu section, parsed against the real blocks as the route parses it. */
const menu = (section: TestNode): BuilderDocument => parseDocument({ sections: { menu: section }, order: ['menu'] }, 'group', registry, { featureOn: () => true })
const link = (settings: Record<string, unknown>) => node('nav_link', settings)

const header = () => menu(node('header_menu', {}, {
  products: link({ label: 'Προϊόντα', route: '/products' }),
  about: link({ label: 'Σχετικά', icon: 'i-heroicons-information-circle', page: 'about' }),
  terms: link({ label: 'Όροι χρήσης', contentPage: 'terms' }),
  blog: link({ label: 'Blog μας', href: 'https://blog.example.com' }),
}))

const footer = () => menu(node('footer_menu', {}, {
  company: node('footer_column', { label: 'Εταιρεία' }, {
    about: link({ label: 'Σχετικά', page: 'about' }),
    privacy: link({ label: 'Απόρρητο', contentPage: 'privacy', icon: 'i-heroicons-lock-closed' }),
  }),
  details: node('footer_column', { label: 'Στοιχεία', showsMerchantIdentity: true }, {
    contact: link({ label: 'Επικοινωνία', route: '/contact' }),
  }),
}))

describe('navigationItems', () => {
  it('gives the header the links the chrome renders: a path as `to`, an external URL as `href`, the icon when there is one', () => {
    expect(menus(header(), everything)).toEqual({
      header: [
        { nodeId: 'products', label: 'Προϊόντα', to: '/products' },
        { nodeId: 'about', label: 'Σχετικά', to: '/about', icon: 'i-heroicons-information-circle' },
        { nodeId: 'terms', label: 'Όροι χρήσης', to: '/terms-of-use' },
        { nodeId: 'blog', label: 'Blog μας', href: 'https://blog.example.com' },
      ],
      nodes: { header: 'menu' },
    })
  })

  it.each([
    ['a space', ' '],
    ['a no-break space', '\u00A0'],
    ['a zero-width space', '\u200B'],
    ['a filler letter nobody sees', '\u3164'],
  ])('draws no link whose label is %s, in any of the three menus', (_, blank) => {
    const links = () => ({
      terms: link({ label: blank, contentPage: 'terms' }),
      contact: link({ label: 'Επικοινωνία', route: '/contact' }),
    })
    const contact = [{ nodeId: 'contact', label: 'Επικοινωνία', to: '/contact' }]

    expect(menus(menu(node('header_menu', {}, links())), everything).header).toEqual(contact)
    expect(menus(menu(node('mobile_menu', {}, links())), everything).mobile).toEqual(contact)
    expect(menus(menu(node('footer_menu', {}, { company: node('footer_column', { label: 'Εταιρεία' }, links()) })), everything).footer)
      .toEqual([{ nodeId: 'company', label: 'Εταιρεία', children: contact }])
  })

  it('draws a link whose label is an emoji alone', () => {
    const home = menu(node('header_menu', {}, { home: link({ label: '🏠', route: '/' }) }))

    expect(menus(home, everything).header).toEqual([{ nodeId: 'home', label: '🏠', to: '/' }])
  })

  it('sends a content page through its legal route, and any other to /info/<slug>', () => {
    const document = menu(node('header_menu', {}, {
      terms: link({ label: 'Όροι', contentPage: 'terms' }),
      faq: link({ label: 'Συχνές', contentPage: 'faq' }),
    }))

    expect(menus(document, everything).header?.map(item => item.to)).toEqual(['/terms-of-use', '/info/faq'])
  })

  it('sends a page type a static route renders to that route', () => {
    const document = menu(node('header_menu', {}, {
      home: link({ label: 'Αρχική', page: 'home' }),
      contact: link({ label: 'Επικοινωνία', page: 'contact' }),
      sale: link({ label: 'Προσφορά', page: 'summer-sale' }),
    }))
    const targets = { ...everything, published: { pages: new Set(['home', 'contact', 'summer-sale']), contentPages: new Set<string>() } }

    expect(menus(document, targets).header?.map(item => item.to)).toEqual(['/', '/contact', '/summer-sale'])
  })

  it('hides a link to a page or content page that is not published, and keeps the rest', () => {
    expect(menus(header(), nothing).header).toEqual([
      { nodeId: 'products', label: 'Προϊόντα', to: '/products' },
      { nodeId: 'blog', label: 'Blog μας', href: 'https://blog.example.com' },
    ])
  })

  it('gives the footer its columns with their links', () => {
    expect(menus(footer(), everything)).toEqual({
      footer: [
        { nodeId: 'company', label: 'Εταιρεία', children: [{ nodeId: 'about', label: 'Σχετικά', to: '/about' }, { nodeId: 'privacy', label: 'Απόρρητο', to: '/privacy-policy', icon: 'i-heroicons-lock-closed' }] },
        { nodeId: 'details', label: 'Στοιχεία', showsMerchantIdentity: true, children: [{ nodeId: 'contact', label: 'Επικοινωνία', to: '/contact' }] },
      ],
      nodes: { footer: 'menu' },
    })
  })

  it('drops a footer column left with no visible link, instead of a bare heading', () => {
    expect(menus(footer(), nothing).footer)
      .toEqual([{ nodeId: 'details', label: 'Στοιχεία', showsMerchantIdentity: true, place: 1, children: [{ nodeId: 'contact', label: 'Επικοινωνία', to: '/contact' }] }])
  })

  it('says what the store leaves out of its footer, and nothing when it leaves out nothing', () => {
    const settled = footer()
    settled.sections.menu!.settings = { hideNewsletter: true }

    expect(menus(settled, everything).footerSettings).toEqual({ hideNewsletter: true })
    expect(menus(footer(), everything)).not.toHaveProperty('footerSettings')
  })

  it('has no footer entry at all when no column is left, which the chrome reads as its built-in menu being used', () => {
    const document = menu(node('footer_menu', {}, {
      only: node('footer_column', { label: 'Μόνο σελίδα' }, { about: link({ label: 'Σχετικά', page: 'about' }) }),
    }))

    expect(menus(document, nothing)).toEqual({ footer: [], nodes: { footer: 'menu' } })
  })

  it('leaves out a disabled link and a disabled menu', () => {
    const document = header()
    const section = document.sections[document.order[0]!]!
    section.blocks![section.blockOrder![0]!]!.disabled = true

    expect(menus(document, everything).header?.[0]).toEqual({ nodeId: 'about', label: 'Σχετικά', to: '/about', icon: 'i-heroicons-information-circle' })

    section.disabled = true
    expect(menus(document, everything)).toEqual({})
  })
})

describe('a link to a record or a page of the store', () => {
  /** A `nav_link@3` node: its `to` is the builder's link setting. */
  const to = (label: string, link: Record<string, unknown>): TestNode => ({ type: 'nav_link@3', settings: { label, to: link } })
  const header = (...links: TestNode[]) => menu(node('header_menu', {}, Object.fromEntries(links.map((item, index) => [`l${index}`, item]))))

  it('gives a product and a category the address they have now, in a header and in a footer column', () => {
    const links = [to('Powerbank', { ref: { kind: 'product', id: 2 } }), to('Κατηγορία', { ref: { kind: 'category', id: 3 } })]

    expect(menus(header(...links), everything).header).toEqual([
      { nodeId: 'l0', label: 'Powerbank', to: '/products/2/mini-powerbank' },
      { nodeId: 'l1', label: 'Κατηγορία', to: '/products/category/3/powerbank' },
    ])
    expect(menus(menu(node('footer_menu', {}, { shop: node('footer_column', { label: 'Κατάστημα' }, { a: links[0]! }) })), everything).footer)
      .toEqual([{ nodeId: 'shop', label: 'Κατάστημα', children: [{ nodeId: 'a', label: 'Powerbank', to: '/products/2/mini-powerbank' }] }])
  })

  it('hides a link to a product the store no longer has, and keeps the rest', () => {
    const document = header(to('Gone', { ref: { kind: 'product', id: 99 } }), to('Επικοινωνία', { route: '/contact' }))

    expect(menus(document, everything).header).toEqual([{ nodeId: 'l1', label: 'Επικοινωνία', to: '/contact' }])
  })

  it('hides a link to a page a switched-off feature takes away', () => {
    const document = header(to('Blog', { route: '/blog' }), to('Προϊόντα', { route: '/products' }))
    const blogOff: LinkTargets = { ...everything, blocked: blockedFeaturePaths({ features: { ...store.features, blog: false, catalogue: true } }) }

    expect(menus(document, blogOff).header).toEqual([{ nodeId: 'l1', label: 'Προϊόντα', to: '/products' }])
  })

  it('gives an external address as `href`, with its icon', () => {
    const document = header({ type: 'nav_link@3', settings: { label: 'Shop', icon: 'i-heroicons-information-circle', to: { href: 'https://example.com/shop' } } })

    expect(menus(document, everything).header).toEqual([{ nodeId: 'l0', label: 'Shop', href: 'https://example.com/shop', icon: 'i-heroicons-information-circle' }])
  })
})

describe('the nav_link block', () => {
  const definition = buildBlockCatalogue(definitions).blocks.find(block => block.type === 'nav_link')!

  it('has one link setting, which Django checks and indexes like every other link', () => {
    expect(definition.linkRefs).toEqual(['/to'])
    expect(definition.refs).toEqual({})
    expect(definition.translatable).toEqual(['/label'])
  })

  it.each([
    ['no target', { label: 'x' }],
    ['a route that is not built in', { label: 'x', to: { route: '/cart' } }],
    ['an http URL', { label: 'x', to: { href: 'http://example.com' } }],
    ['a typed path', { label: 'x', to: '/blog' }],
    ['a content page slug Django would not index', { label: 'x', to: { ref: { kind: 'contentPage', id: 'a'.repeat(65) } } }],
    ['an empty label', { label: '', to: { route: '/blog' } }],
  ])('is refused with %s', (_, settings) => {
    expect(registry.get('nav_link')!.schema.safeParse(settings).success).toBe(false)
  })

  it.each([
    ['a route', { route: '/blog' }],
    ['an external address', { href: 'https://example.com' }],
    ['a product', { ref: { kind: 'product', id: 2 } }],
    ['a category', { ref: { kind: 'category', id: 3 } }],
    ['a blog post', { ref: { kind: 'blogPost', id: 4 } }],
    ['a blog category', { ref: { kind: 'blogCategory', id: 5 } }],
    ['a page type', { ref: { kind: 'page', id: 'about' } }],
    ['a content page with a slug of the longest length Django indexes', { ref: { kind: 'contentPage', id: 'a'.repeat(64) } }],
  ])('accepts a link to %s', (_, link) => {
    expect(registry.get('nav_link')!.schema.safeParse({ label: 'x', to: link }).success).toBe(true)
  })
})
