import { describe, expect, it } from 'vitest'
import { withoutLostWindows } from '~~/shared/builder/windows'
import { staticChildId } from '~~/shared/builder/staticParts'
import type { BuilderDocument, BuilderNode } from '~~/shared/types/builder'
import { realBlocks } from '~~/test/helpers/realBlocks'

/** A button that opens a window keeps it only where a visitor finds it: with none, the page draws no button that does nothing. */
const registry = new Map(realBlocks.map(block => [block.type, block]))
const node = (type: string, settings: Record<string, unknown> = {}, blocks: Record<string, BuilderNode> = {}, extra: Partial<BuilderNode> = {}): BuilderNode =>
  ({ type: `${type}@1`, settings, ...(Object.keys(blocks).length > 0 && { blocks, blockOrder: Object.keys(blocks) }), ...extra })
const opener = (window = 'w') => node('button', { label: 'Μεγέθη', action: { kind: 'openWindow', window } })
const words = node('text', { content: '<p>S, M, L</p>' })
const page = (first: Record<string, BuilderNode>, second: Record<string, BuilderNode>, extra: Partial<BuilderNode> = {}): BuilderDocument =>
  ({ sections: { a: node('free_section', {}, first), b: node('free_section', {}, second, extra) }, order: ['a', 'b'] })
const targetOf = (document: BuilderDocument) => (withoutLostWindows(document, registry).sections.a!.blocks!.go!.settings.action as { window?: string }).window

describe('withoutLostWindows', () => {
  it.each([
    ['in another section', { w: node('modal', { title: 'Μεγέθη' }, { t: words }) }],
    ['a panel', { w: node('slideover', { title: 'Μεγέθη' }, { t: words }) }],
    ['with a line of text alone', { w: node('modal', { title: 'Μεγέθη', description: 'S έως XL' }) }],
    ['with something in its foot alone', { w: node('modal', { title: 'Μεγέθη' }, { [staticChildId('w', 'footer')]: node('element_slot', {}, { t: words }) }) }],
    ['in a card', { c: node('card', {}, { w: node('modal', { title: 'Μεγέθη' }, { t: words }) }) }],
    ['with a plain line', { w: node('modal', { title: 'Μεγέθη' }, { l: node('separator') }) }],
    ['with a number alone', { w: node('modal', { title: 'Μεγέθη' }, { p: node('progress', { label: 'Πρόοδος', modelValue: 0 }) }) }],
    ['with one tab filled in', { w: node('modal', { title: 'Μεγέθη' }, { t: node('tabs', {}, { a: node('tabs_item', { label: 'Υλικά', content: 'Βαμβάκι' }) }) }) }],
    ['with a picture', { w: node('modal', { title: '<b>' }, { i: node('image', { image: { status: 'ok', value: { path: 'a.jpg' } } }) }) }],
    ...['blog_posts', 'language_select', 'page_contents', 'search', 'store_menu'].map(type => [`with ${type} alone, which the store fills`, { w: node('modal', { title: 'Μενού' }, { s: node(type) }) }] as [string, Record<string, BuilderNode>]),
    ['with a form alone', { w: node('modal', { title: 'Ζητήστε προσφορά' }, { f: node('form', { purpose: 'Για να απαντήσουμε.' }, { e: node('input', { label: 'Email' }), [staticChildId('f', 'submitButton')]: node('button', { label: 'Αποστολή' }) }) }) }],
    ['with a form of one choice', { w: node('modal', { title: 'Ραντεβού' }, { f: node('form', {}, { h: node('select', { label: 'Ώρα' }, { a: node('select_item', { label: 'Πρωί' }) }) }) }) }],
    ['whose own button is hidden', { w: node('modal', { title: 'Μεγέθη' }, { [staticChildId('w', 'trigger')]: { ...node('button'), disabled: true }, t: words }) }],
  ])('keeps a window %s', (_, second) => {
    const document = page({ go: opener() }, second)
    expect(targetOf(document)).toBe('w')
    expect(withoutLostWindows(document, registry)).toEqual(document)
  })

  it.each<[string, Record<string, BuilderNode>, Partial<BuilderNode>?]>([
    ['that is gone', {}],
    ['that is hidden', { w: node('modal', { title: 'Μεγέθη' }, { t: words }, { disabled: true }) }],
    ['in a hidden section', { w: node('modal', { title: 'Μεγέθη' }, { t: words }) }, { disabled: true }],
    ['in a hidden card', { c: node('card', {}, { w: node('modal', { title: 'Μεγέθη' }, { t: words }) }, { disabled: true }) }],
    ['with only a label', { w: node('modal', { title: 'Μεγέθη' }, { b: node('button', { label: 'Αγορές' }) }) }],
    ['with a lost action', { w: node('modal', { title: 'Μεγέθη' }, { b: node('button', { action: { kind: 'addToCart', product: { status: 'missing' } } }) }) }],
    ['with only a button for an empty panel', { w: node('modal', { title: 'Μεγέθη' }, { b: opener('v') }), v: node('slideover', { title: 'Υλικά' }) }],
    ['with only a cycle of buttons', { w: node('modal', { title: 'Μεγέθη' }, { b: opener('v') }), v: node('slideover', { title: 'Υλικά' }, { c: opener('w') }) }],
    ['with only an empty nested window', { w: node('modal', { title: 'Μεγέθη' }, { v: node('slideover', { title: 'Υλικά' }, { 'v-trigger': node('button', { label: 'Δείτε' }) }) }) }],
    ['with no title', { w: node('modal', { title: ' ' }, { t: words }) }],
    ['with nothing in it but its own button', { w: node('modal', { title: 'Μεγέθη' }, { [staticChildId('w', 'trigger')]: node('button', { label: 'Δείτε περισσότερα' }), [staticChildId('w', 'footer')]: node('element_slot') }) }],
    ['with a text nobody has written', { w: node('modal', { title: 'Μεγέθη' }, { t: node('text'), u: node('text', { content: '<p> </p>' }), c: node('card', {}, { t2: node('text') }) }) }],
    ['with a picture that is gone', { w: node('modal', { title: 'Μεγέθη' }, { i: node('image', { image: { status: 'missing' } }) }) }],
    ['with the page\'s trail alone, which stays on the page', { w: node('modal', { title: 'Μεγέθη' }, { t: node('page_trail') }) }],
    ['with a form that asks nothing yet', { w: node('modal', { title: 'Φόρμα' }, { f: node('form', { purpose: 'Για να απαντήσουμε.' }, { e: node('input'), n: node('input', { placeholder: 'π.χ. Μαρία' }), h: node('select', { label: 'Ώρα' }, { a: node('select_item') }), t: words, [staticChildId('f', 'submitButton')]: node('button', { label: 'Αποστολή' }) }) }) }],
    ['that is no window', { w: node('card', { title: 'Μεγέθη' }, { t: words }) }],
  ])('leaves a button without a window %s, and leaves its action, so it falls back to no link', (_, second, extra) => {
    const { sections } = withoutLostWindows(page({ go: opener() }, second, extra), registry)
    expect(sections.a!.blocks!.go!.settings).toEqual({ label: 'Μεγέθη', action: { kind: 'openWindow' } })
  })

  it('keeps every button of a long chain of windows whose last has something, two to each window', () => {
    const windows = Object.fromEntries(Array.from({ length: 24 }, (_, at) => [`w${at}`, node('modal', { title: 'Μεγέθη' }, at === 23 ? { t: words } : { [`a${at}`]: opener(`w${at + 1}`), [`b${at}`]: opener(`w${at + 1}`) })]))
    const document = page({ go: opener('w0') }, windows)
    expect(withoutLostWindows(document, registry)).toEqual(document)
  })

  it('leaves a button in a window without that same window, but with another', () => {
    const document = page({ go: opener(), w: node('modal', { title: 'Μεγέθη' }, { again: opener('w'), other: opener('v') }) }, { v: node('modal', { title: 'Υλικά' }, { t: words }) })
    const inside = withoutLostWindows(document, registry).sections.a!.blocks!.w!.blocks!
    expect([inside.again!.settings.action, inside.other!.settings.action]).toEqual([{ kind: 'openWindow' }, { kind: 'openWindow', window: 'v' }])
  })
})
