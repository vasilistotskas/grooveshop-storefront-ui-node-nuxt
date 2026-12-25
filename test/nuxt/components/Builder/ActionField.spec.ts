import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderActionField from '~/components/Builder/ActionField.vue'
import BuilderLinkField from '~/components/Builder/LinkField.vue'
import BuilderRecordPicker from '~/components/Builder/RecordPicker.vue'
import { makePromotion } from '~~/test/fixtures/promotion'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * What a button does, chosen in one control: a link, or an action on a record
 * the merchant picks. Nothing is written until there is a record, so what is
 * saved always works.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const OFFERS = '/api/promotions'

beforeEach(() => {
  clearNuxtData()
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

    expect(kinds()).toEqual(['link', 'addToCart', 'addToFavourites', 'copyCode'])
    expect(wrapper.findComponent(BuilderLinkField).props('value')).toEqual({ route: '/products' })
    expect(api.callsTo(OFFERS)).toEqual([])
  })

  it.each([
    ['cart', ['link', 'addToFavourites', 'copyCode']],
    ['favourites', ['link', 'addToCart', 'copyCode']],
    ['promotions', ['link', 'addToCart', 'addToFavourites']],
    ['catalogue', ['link', 'copyCode']],
  ] as const)('leaves out what needs %s in a store without it', async (feature, offered) => {
    setTenantFeatures({ cart: true, catalogue: true, favourites: true, promotions: true, [feature]: false })

    expect((await mount()).kinds()).toEqual(offered)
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
