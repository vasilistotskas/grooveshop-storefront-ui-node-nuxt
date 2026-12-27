import { describe, expect, it } from 'vitest'
import cases from '~~/test/fixtures/builder/template-cases.json'
import { builderAnchorRule, builderStandardPage, builderUnsavedGroups, builderUnsavedPages, moveBuilderNode, withBuilderAnchor, withLeadingAnchor, withProposedAnchor } from '~/utils/builderAnchor'
import { buildDesignCatalogue } from '~~/server/utils/builderCatalogue'
import { PAGE_ANCHORS } from '~~/shared/utils/staticLayoutRoutes'
import type { BuilderNode } from '~~/shared/types/builder'
import type { BuilderWorkingCopy } from '~~/shared/types/builderEditor'
import { storeWithFeatures } from '~~/test/fixtures/tenantConfig'
import { realBlocks } from '~~/test/helpers/realBlocks'

const blocks = new Map(realBlocks.map(block => [block.type, block]))
const copyOf = (sections: Array<[string, BuilderNode]>, i18n: BuilderWorkingCopy['i18n'] = {}): BuilderWorkingCopy =>
  ({ draft: { sections: Object.fromEntries(sections), order: sections.map(([id]) => id) }, i18n })
const node = (type: string, rest: Partial<BuilderNode> = {}): BuilderNode => ({ type, settings: {}, ...rest })
const FORM = node('contact_form@1')

/**
 * The editor gives a stored document its missing anchor as Django's stored
 * upgrade does (`with_anchor`): the shared cases' `stored`. One Django refuses
 * is left as it is, to be put right by the person.
 */
describe('withBuilderAnchor', () => {
  it.each(cases.filter(({ stored }) => stored))('$name', ({ anchor, sections, stored }) => {
    const page = Object.entries(PAGE_ANCHORS).find(([, type]) => type === anchor)![0]
    const copy = copyOf(sections.map(([id, type]) => [id!, node(type!)]))

    expect(withBuilderAnchor(`template:${page}`, copy, blocks).draft.order).toEqual(stored)
  })

  it('takes neither of two out, for the person to choose', () => {
    const twice = copyOf([['form', FORM], ['again', FORM]])

    expect(withBuilderAnchor('template:contact', twice, blocks)).toBe(twice)
  })

  it('gives the copy itself back when nothing is missing', () => {
    const whole = copyOf([['form', FORM]])
    const home = copyOf([])

    expect(withBuilderAnchor('template:contact', whole, blocks)).toBe(whole)
    expect(withBuilderAnchor('template:home', home, blocks)).toBe(home)
    expect(withBuilderAnchor('group:mobile', home, blocks)).toBe(home)
  })

  it('adds the standard page\'s own, keeps the translations, and takes no id a nested block has', () => {
    const section = node('faq@1', { blocks: { contact_form: node('faq_item@1') }, blockOrder: ['contact_form'] })
    const copy = copyOf([['questions', section]], { en: { questions: { '/title': 'Questions' } } })

    expect(withBuilderAnchor('page:contact', copy, blocks)).toEqual({
      draft: { sections: { questions: section, contact_form_2: FORM }, order: ['questions', 'contact_form_2'] },
      i18n: copy.i18n,
    })
  })
})

describe('withLeadingAnchor', () => {
  it('puts a message above every section, and leaves every other page as it is', () => {
    const news = node('message_result@1')
    const text = node('rich_text@1')

    expect(withLeadingAnchor('template:message', copyOf([['text', text], ['news', news], ['faq', node('faq@3')]])).draft.order).toEqual(['news', 'text', 'faq'])
    const first = copyOf([['news', news], ['text', text]])
    expect(withLeadingAnchor('template:message', first)).toBe(first)
    const contact = copyOf([['text', text], ['form', FORM]])
    expect(withLeadingAnchor('template:contact', contact)).toBe(contact)
    expect(withLeadingAnchor('theme', contact)).toBe(contact)
  })
})

describe('withProposedAnchor', () => {
  const page = node('account_page@1')
  const text = node('rich_text@1')
  const base = copyOf([['page', page], ['text', text]])
  const shape = ({ draft }: BuilderWorkingCopy) => draft.order.map(id => [id, draft.sections[id]!.blockOrder ?? []])

  it.each([
    ['puts something above it', copyOf([['new', text], ['page', page], ['text', text]]), [['page', []], ['new', []], ['text', []]]],
    ['leaves it out', copyOf([['new', text], ['text', text]]), [['page', []], ['new', []], ['text', []]]],
    ['puts it inside another section', copyOf([['text', { ...text, blocks: { page, other: text }, blockOrder: ['page', 'other'] }]]), [['page', []], ['text', ['other']]]],
  ])('has a working part that stays first there when the proposal %s', (_case, proposed, wanted) => {
    expect(shape(withProposedAnchor('template:account-page', base, proposed))).toEqual(wanted)
  })

  it('leaves what was in one that is left out to the proposal', () => {
    const cart = copyOf([['cart', node('cart_main@1', { blocks: { extras: node('element_group@1') }, blockOrder: ['extras'] })]])
    expect(withProposedAnchor('template:cart', cart, copyOf([['text', text]])).draft.sections.cart).toEqual(node('cart_main@1'))
  })

  it('is the proposal itself on a page whose working part moves, and on one that has none', () => {
    const proposed = copyOf([['text', text], ['form', FORM]])
    expect(withProposedAnchor('template:contact', copyOf([['form', FORM]]), proposed)).toBe(proposed)
    expect(withProposedAnchor('template:home', copyOf([['text', text]]), proposed)).toBe(proposed)
  })
})

describe('builderStandardPage', () => {
  it.each(['default', 'webside'])('is the page the catalogue of the design %s names, untranslated', (design) => {
    const { templateDefaults } = buildDesignCatalogue(realBlocks, design)

    expect(Object.keys(templateDefaults).sort()).toEqual(Object.keys(PAGE_ANCHORS).sort())
    for (const [page, draft] of Object.entries(templateDefaults)) {
      expect(builderStandardPage(`template:${page}`, blocks, design)).toEqual({ draft, i18n: {} })
    }
  })

  it('is none for a page without a working part of its own', () => {
    expect(builderStandardPage('template:home', blocks, 'default')).toBeUndefined()
    expect(builderStandardPage('theme', blocks, 'default')).toBeUndefined()
  })
})

describe('builderUnsavedPages', () => {
  it('names the templates of the design nobody has saved, under either key', () => {
    expect(builderUnsavedPages(['template:home', 'theme'], storeWithFeatures())).toEqual(['template:products', 'template:products-category', 'template:product', 'template:search', 'template:blog', 'template:blog-category', 'template:blog-categories', 'template:blog-author', 'template:blog-post', 'template:blog-post-middle', 'template:offers', 'template:gift-cards', 'template:loyalty-program', 'template:content-page', 'template:message', 'template:cart', 'template:account', 'template:account-page', 'template:sign-in', 'template:sign-up', 'template:not-found', 'template:contact', 'template:feedback', 'template:withdrawal', 'template:about', 'template:vision'])
    expect(builderUnsavedPages(['template:home', 'template:contact', 'page:withdrawal', 'template:products', 'template:search', 'template:blog-post', 'template:blog-post-middle', 'page:about'], storeWithFeatures())).toEqual(['template:products-category', 'template:product', 'template:blog', 'template:blog-category', 'template:blog-categories', 'template:blog-author', 'template:offers', 'template:gift-cards', 'template:loyalty-program', 'template:content-page', 'template:message', 'template:cart', 'template:account', 'template:account-page', 'template:sign-in', 'template:sign-up', 'template:not-found', 'template:feedback', 'template:vision'])
  })

  it('leaves out a page the store does not serve', () => {
    expect(builderUnsavedPages(['template:home'], storeWithFeatures(['feedback', 'catalogue', 'cart', 'blog', 'promotions', 'loyalty', 'giftCards', 'customerAccounts']))).toEqual(['template:content-page', 'template:message', 'template:not-found', 'template:contact', 'template:withdrawal', 'template:about', 'template:vision'])
  })

  it('includes a design\'s own templates only for that design', () => {
    const webside = { ...storeWithFeatures(['feedback', 'catalogue', 'cart', 'blog', 'promotions', 'loyalty', 'giftCards', 'customerAccounts']), schemaName: 'webside' }
    const ekfyseos = { ...storeWithFeatures(['feedback', 'catalogue', 'cart', 'blog', 'promotions', 'loyalty', 'giftCards', 'customerAccounts']), schemaName: 'ekfyseosfyteias' }

    expect(builderUnsavedPages(['template:home'], webside)).toEqual(['template:content-page', 'template:message', 'template:not-found', 'template:contact', 'template:withdrawal', 'template:about', 'template:vision', 'template:what-is-microlearning', 'template:why-microlearning'])
    expect(builderUnsavedPages(['template:home'], ekfyseos)).toEqual(['template:content-page', 'template:message', 'template:not-found', 'template:contact', 'template:withdrawal', 'template:about', 'template:vision'])
    expect(builderUnsavedPages(['template:home'], null)).not.toContain('template:what-is-microlearning')
  })
})

describe('the footer', () => {
  const words = node('free_section@1')
  const footer = node('footer_menu@1')

  it('is offered until the store saves one, with the header and the phone\'s menu', () => {
    expect(builderUnsavedGroups(['template:home', 'group:header'])).toEqual(['group:mobile', 'group:footer'])
    expect(builderUnsavedGroups(['group:footer', 'group:header', 'group:mobile'])).toEqual([])
  })

  it('is moved, never hidden or removed', () => {
    const { draft } = copyOf([['words', words], ['menu', footer]])

    expect(builderAnchorRule('group:footer', draft, 'menu')).toEqual({ anchor: true, staysFirst: false, mayHide: false, mayRemove: false })
    expect(builderAnchorRule('group:footer', draft, 'words')).toEqual({ anchor: false, staysFirst: false, mayHide: true, mayRemove: true })
    expect(builderAnchorRule('group:header', copyOf([['menu', node('header_menu@1')]]).draft, 'menu')).toEqual({ anchor: true, staysFirst: false, mayHide: false, mayRemove: false })
    // The phone's menu may go: the phone lists the header's links then, or its design's own.
    expect(builderAnchorRule('group:mobile', copyOf([['menu', node('mobile_menu@1')]]).draft, 'menu')).toEqual({ anchor: false, staysFirst: false, mayHide: true, mayRemove: true })
  })

  it('is given to a document that lost it, last, as Django stores it, and leaves one that has it alone', () => {
    const lost = copyOf([['words', words]])
    const today = copyOf([['menu', footer]])

    expect(withBuilderAnchor('group:footer', lost, blocks).draft).toEqual({ sections: { words, footer_menu: footer }, order: ['words', 'footer_menu'] })
    expect(withBuilderAnchor('group:footer', today, blocks)).toBe(today)
  })
})

describe('builderAnchorRule', () => {
  const rule = (sections: Array<[string, BuilderNode]>, id: string, key = 'template:contact') => builderAnchorRule(key, copyOf(sections).draft, id)

  it('neither hides nor removes the only one', () => {
    expect(rule([['text', node('rich_text@1')], ['form', FORM]], 'form')).toEqual({ anchor: true, staysFirst: false, mayHide: false, mayRemove: false })
  })

  it('leaves every other section alone', () => {
    const free = { anchor: false, staysFirst: false, mayHide: true, mayRemove: true }

    expect(rule([['text', node('rich_text@1')], ['form', FORM]], 'text')).toEqual(free)
    expect(rule([['form', FORM]], 'form', 'template:feedback')).toEqual(free)
  })

  it('lets what Django refuses be put right: a hidden one shown, one of two removed', () => {
    expect(rule([['form', { ...FORM, disabled: true }]], 'form')).toEqual({ anchor: true, staysFirst: false, mayHide: true, mayRemove: false })
    expect(rule([['form', FORM], ['again', FORM]], 'again')).toEqual({ anchor: true, staysFirst: false, mayHide: false, mayRemove: true })
  })
  it('says of one that leads its page that it stays first, and of no other', () => {
    expect(rule([['cart', node('cart_main@1')], ['text', node('rich_text@1')]], 'cart', 'template:cart')).toEqual({ anchor: true, staysFirst: true, mayHide: false, mayRemove: false })
    expect(rule([['cart', node('cart_main@1')], ['text', node('rich_text@1')]], 'text', 'template:cart')).toEqual({ anchor: false, staysFirst: false, mayHide: true, mayRemove: true })
  })
})

describe('moveBuilderNode', () => {
  const text = node('rich_text@1')

  it('moves nothing over a working part that leads its page, nor that part, and gives the copy itself back', () => {
    const cart = copyOf([['cart', node('cart_main@1')], ['text', text], ['more', text]])

    expect(moveBuilderNode('template:cart', cart, 'text', 0)).toBe(cart)
    expect(moveBuilderNode('template:cart', cart, 'cart', 1)).toBe(cart)
    expect(moveBuilderNode('template:cart', cart, 'more', 1).draft.order).toEqual(['cart', 'more', 'text'])
  })

  it('moves a section and the working part of any other page past each other, and nothing past an end', () => {
    const contact = copyOf([['form', FORM], ['text', text]])

    expect(moveBuilderNode('template:contact', contact, 'text', 0).draft.order).toEqual(['text', 'form'])
    expect(moveBuilderNode('template:contact', contact, 'form', 1).draft.order).toEqual(['text', 'form'])
    expect(moveBuilderNode('template:contact', contact, 'text', 2)).toBe(contact)
  })
})
