import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderActionField from '~/components/Builder/ActionField.vue'
import BuilderLinkField from '~/components/Builder/LinkField.vue'
import BuilderRecordPicker from '~/components/Builder/RecordPicker.vue'
import type { BuilderNode } from '~~/shared/types/builder'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { makePromotion } from '~~/test/fixtures/promotion'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * What a button does, chosen in one control: a link, or an action on a record
 * the merchant picks. Nothing is written until there is a record, so what is
 * saved always works.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const { selected } = await vi.hoisted(async () => ({ selected: (await import('vue')).ref<string>() }))
mockNuxtImport('useBuilderEditorView', original => () => ({ ...original(), selected }))

const OFFERS = '/api/promotions'
const DOCUMENT = 'template:home'

beforeEach(() => {
  clearNuxtData()
  resetBuilderEditorStores()
  selected.value = undefined
  setTenant()
  setTenantFeatures({ cart: true, catalogue: true, favourites: true, promotions: true })
  api.routes({
    '/api/builder/link-labels': { product: { 5: { label: 'Λάμπα', active: true } } },
    [OFFERS]: [makePromotion({ id: 3, name: 'Καλοκαίρι', code: 'SUMMER10' }), makePromotion({ id: 4, name: 'Αυτόματη', code: null })],
  })
})

async function mount(value?: Record<string, unknown>, link?: unknown) {
  const updates: unknown[] = []
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, {
      default: () => h(BuilderActionField, {
        'label': 'Τι κάνει', value, link, 'linkLabel': 'Σύνδεσμος', 'disabled': false,
        'onUpdate': (next: unknown) => updates.push(next),
        'onUpdate-link': (next: unknown) => updates.push({ link: next }),
      }),
    }),
  }))
  await flushPromises()
  const select = () => wrapper.findComponent({ name: 'USelect' })
  const choose = async (mode: string) => {
    select().vm.$emit('update:modelValue', mode)
    await flushPromises()
  }
  const kinds = () => (select().props('items') as Array<{ value: string }>).map(({ value }) => value)
  return { wrapper, updates, choose, kinds }
}

describe('Builder/ActionField', () => {
  it('starts as a link, and offers what the store can do', async () => {
    const { wrapper, kinds } = await mount(undefined, { route: '/products' })

    expect(kinds()).toEqual(['link', 'addToCart', 'addToFavourites', 'copyCode', 'openWindow'])
    expect(wrapper.findComponent(BuilderLinkField).props('value')).toEqual({ route: '/products' })
    expect(api.callsTo(OFFERS)).toEqual([])
  })

  it.each([
    ['cart', ['link', 'addToFavourites', 'copyCode', 'openWindow']],
    ['favourites', ['link', 'addToCart', 'copyCode', 'openWindow']],
    ['promotions', ['link', 'addToCart', 'addToFavourites', 'openWindow']],
    ['catalogue', ['link', 'copyCode', 'openWindow']],
  ] as const)('leaves out what needs %s in a store without it', async (feature, offered) => {
    setTenantFeatures({ cart: true, catalogue: true, favourites: true, promotions: true, [feature]: false })

    expect((await mount()).kinds()).toEqual(offered)
  })

  it('leaves out what changes the cart on the checkout, and offers it on the confirmation', async () => {
    selected.value = 'template:checkout/cta'
    const { wrapper, kinds } = await mount()
    expect(kinds()).toEqual(['link', 'copyCode', 'openWindow'])
    expect(wrapper.text()).not.toContain('το κουμπί δεν εμφανίζεται')

    selected.value = 'template:checkout-success/cta'
    await flushPromises()
    expect(kinds()).toEqual(['link', 'addToCart', 'addToFavourites', 'copyCode', 'openWindow'])
  })

  it('says that a button brought to the checkout with such an action does not show there, and lets it be changed', async () => {
    selected.value = 'template:checkout/cta'
    const { wrapper, kinds, choose } = await mount({ kind: 'addToCart', product: 5 })
    expect(kinds()).toEqual(['link', 'addToCart', 'copyCode', 'openWindow'])
    expect(wrapper.text()).toContain('το κουμπί δεν εμφανίζεται')

    await choose('link')
    expect(wrapper.text()).not.toContain('το κουμπί δεν εμφανίζεται')
  })

  it('writes an action once its product is picked, not before', async () => {
    const { wrapper, updates, choose } = await mount()
    await choose('addToCart')
    expect(updates).toEqual([])

    wrapper.findComponent(BuilderRecordPicker).vm.$emit('update', { kind: 'product', id: 5 })

    expect(updates).toEqual([{ kind: 'addToCart', product: 5 }])
  })

  it('keeps the product when only what is done with it changes', async () => {
    const { updates, choose } = await mount({ kind: 'addToCart', product: 5 })

    await choose('addToFavourites')

    expect(updates).toEqual([{ kind: 'addToFavourites', product: 5 }])
  })

  it('takes the action out when the button is to lead somewhere', async () => {
    const { wrapper, updates, choose } = await mount({ kind: 'addToCart', product: 5 })
    await choose('link')
    wrapper.findComponent(BuilderLinkField).vm.$emit('update', { route: '/offers' })

    expect(updates).toEqual([undefined, { link: { route: '/offers' } }])
  })

  it('lists the public offers that have a code, by name and code', async () => {
    const { wrapper, updates, choose } = await mount()
    await choose('copyCode')
    const menu = wrapper.findComponent({ name: 'USelectMenu' })

    await vi.waitFor(() => expect(menu.props('items')).toEqual([{ label: 'Καλοκαίρι', description: 'SUMMER10', value: 3 }]))
    menu.vm.$emit('update:modelValue', 3)
    expect(updates).toEqual([{ kind: 'copyCode', promotion: 3 }])
  })

  it('says when the chosen offer is no longer one a page can show', async () => {
    const { wrapper } = await mount({ kind: 'copyCode', promotion: 99 })

    await vi.waitFor(() => expect(wrapper.text()).toContain('Προσφορά #99'))
    expect(wrapper.findComponent({ name: 'USelectMenu' }).props('items')).toHaveLength(2)
    expect(wrapper.text()).toContain('Η προσφορά έληξε ή δεν έχει πια κωδικό για τους πελάτες')
  })
})

describe('a button that opens a window', () => {
  const node = (type: string, settings: Record<string, unknown> = {}, blocks: Record<string, BuilderNode> = {}, disabled = false): BuilderNode =>
    ({ type: `${type}@1`, settings, ...(disabled && { disabled }), ...(Object.keys(blocks).length > 0 && { blocks, blockOrder: Object.keys(blocks) }) })
  /** Edits the button `picked` on a page of these elements. */
  async function openPage(blocks: Record<string, BuilderNode>, picked = 'go') {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [`/api/builder/documents/${encodeURIComponent(DOCUMENT)}`]: { ...makeBuilderDocumentRow(), draft: { sections: { s: node('free_section', {}, blocks) }, order: ['s'] }, i18n: {}, draftCatalogueHash: 'h' },
    })
    await useBuilderEditorStore().open(DOCUMENT)
    selected.value = `${DOCUMENT}/${picked}`
  }
  const windows = (wrapper: Awaited<ReturnType<typeof mount>>['wrapper']) => (wrapper.findAllComponents({ name: 'USelect' })[1]?.props('items') as { label: string, value: string }[] | undefined)?.map(({ label, value }) => [label, value])

  it('is given a window of the page by its title, and changes once one is picked', async () => {
    await openPage({ go: node('button'), a: node('modal', { title: 'Μεγέθη' }), c: node('card', {}, { b: node('slideover', { title: 'Παράδοση' }) }), d: node('modal', { title: 'Μεγέθη' }), e: node('modal') })
    const { wrapper, updates, choose } = await mount()
    await choose('openWindow')

    expect(windows(wrapper)).toEqual([['Μεγέθη (1)', 'a'], ['Παράδοση', 'b'], ['Μεγέθη (2)', 'd'], ['Παράθυρο', 'e']])
    expect(wrapper.text()).toContain('Το κουμπί αλλάζει μόλις διαλέξετε παράθυρο.')
    expect(updates).toEqual([])
    wrapper.findAllComponents({ name: 'USelect' })[1]!.vm.$emit('update:modelValue', 'b')
    expect(updates).toEqual([{ kind: 'openWindow', window: 'b' }])
  })

  it('is not offered the window it stands in, at any depth', async () => {
    await openPage({ a: node('modal', { title: 'Μεγέθη' }, { c: node('card', {}, { go: node('button') }) }), b: node('modal', { title: 'Υλικά' }) })
    const { wrapper, choose } = await mount()
    await choose('openWindow')

    expect(windows(wrapper)).toEqual([['Υλικά', 'b']])
  })

  it.each([
    ['has none to open', { go: node('button') }, undefined, 'Προσθέστε πρώτα «Παράθυρο» ή «Πλαϊνό πάνελ»'],
    ['lost the one it had', { go: node('button'), b: node('modal') }, 'gone', 'δεν υπάρχει πια'],
    ['opens one with nothing in it', { go: node('button'), a: node('modal', { title: 'Μεγέθη' }, { t: node('text') }) }, 'a', 'δεν έχει ακόμη τίτλο ή περιεχόμενο'],
    ['opens one with only a button without a link', { go: node('button'), a: node('modal', { title: 'Μεγέθη' }, { b: node('button', { label: 'Αγορές' }) }) }, 'a', 'δεν έχει ακόμη τίτλο ή περιεχόμενο'],
    ['opens one leading only to an empty panel', { go: node('button'), a: node('modal', { title: 'Μεγέθη' }, { b: node('button', { action: { kind: 'openWindow', window: 'c' } }) }), c: node('slideover', { title: 'Υλικά' }) }, 'a', 'δεν έχει ακόμη τίτλο ή περιεχόμενο'],
    ['opens one without a title', { go: node('button'), a: node('modal', { description: 'Σε εκατοστά' }) }, 'a', 'δεν έχει ακόμη τίτλο ή περιεχόμενο'],
    ['opens one that is hidden', { go: node('button'), a: node('modal', {}, {}, true) }, 'a', 'Αυτό το παράθυρο είναι κρυφό'],
    ['opens one in something hidden', { go: node('button'), c: node('card', {}, { a: node('modal') }, true) }, 'a', 'Αυτό το παράθυρο είναι κρυφό'],
  ])('says so when it %s', async (_, blocks, window, words) => {
    await openPage(blocks)
    const { wrapper, choose } = await mount(window ? { kind: 'openWindow', window } : undefined)
    if (!window) await choose('openWindow')

    expect(wrapper.text()).toContain(words)
  })

  it('has nothing to say of one a visitor finds', async () => {
    await openPage({ go: node('button'), a: node('modal', { title: 'Μεγέθη', description: 'Σε εκατοστά' }) })
    const { wrapper } = await mount({ kind: 'openWindow', window: 'a' })

    expect(wrapper.findAll('p')).toHaveLength(0)
  })
})
