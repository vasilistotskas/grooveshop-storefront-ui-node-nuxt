import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import FreeSection from '~/components/PageSection/FreeSection.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** A free section draws what a merchant put in it, each element with its own settings, whatever holds it. */
const PLATFORM_PATH = 'https://assets.platform.test/media_stream-image'
const picture = (alt: string) => makeResolvedImage('media/shop_a/uploads/team/anna.jpg', alt)
const badge = (nodeId: string, label = nodeId): ElementItem => ({ type: 'badge', part: { nodeId, label } })
const button = (nodeId: string, part: Partial<UiPart> = {}): ElementItem => ({ type: 'button', part: { nodeId, label: nodeId, to: '/products', ...part } })

async function mountSection(elements: ElementItem[], props: Record<string, unknown> = {}, canvas = false) {
  surface.current = canvas ? 'canvas' : null
  return mountSuspended(defineComponent({
    setup() {
      provideClosedElements()
      if (canvas) provideBuilderMark()
      return () => h(FreeSection, { elements, ...props })
    },
  }), { route: false })
}

beforeEach(() => {
  useRuntimeConfig().public.mediaStreamPath = PLATFORM_PATH
  setTenant({ schemaName: 'test', assetsDomain: '' })
})

describe('PageSection/FreeSection', () => {
  it('draws the page\'s trail alone in the room of a trail, and as a band beside anything else', async () => {
    const trail: ElementItem = { type: 'page_trail', part: { nodeId: 't', placed: true } }
    const Page = (elements: ElementItem[]) => defineComponent({
      setup() {
        providePageTrail(() => null, 'our-story').crumbs.value = () => h('nav', 'Αρχική')
        return () => h(FreeSection, { elements })
      },
    })
    surface.current = null
    const alone = await mountSuspended(Page([trail]), { route: false })
    const beside = await mountSuspended(Page([trail, badge('Νέο')]), { route: false })
    await vi.waitFor(() => expect([alone, beside].map(wrapper => wrapper.find('nav').exists())).toEqual([true, true]))

    expect([alone, beside].map(wrapper => wrapper.find('.band-ruled').exists())).toEqual([false, true])
  })

  it('puts small elements in a row at their own width, and gives a wide one a row of its own', async () => {
    const wrapper = await mountSection([button('Πρώτο'), button('Δεύτερο'), { type: 'card', part: { nodeId: 'c', title: 'Κάρτα' } }])
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κάρτα'))

    const row = wrapper.get('a').element.parentElement!
    expect(row.className).toContain('flex-wrap')
    expect([...row.children].map(child => child.className.split(' ').includes('w-full'))).toEqual([false, false, true])
  })

  it('draws the heading row of a band, and the titles inside under it, level by level', async () => {
    const card = (title: string, elements: ElementItem[] = []): ElementItem => ({ type: 'card', part: { nodeId: title, title, elements } })
    const headings = (wrapper: { findAll: (selector: string) => { element: Element, text: () => string }[] }) => wrapper.findAll('h2, h3, h4, h5, h6').map(node => [node.element.tagName, node.text()])
    const inside = [card('Έξω', [card('Μέσα')])]

    const named = await mountSection(inside, { heading: 'Ενότητα' })
    await vi.waitFor(() => expect(headings(named)).toEqual([['H2', 'Ενότητα'], ['H3', 'Έξω'], ['H4', 'Μέσα']]))
    const unnamed = await mountSection(inside)
    await vi.waitFor(() => expect(headings(unnamed)).toEqual([['H2', 'Έξω'], ['H3', 'Μέσα']]))
  })

  it('puts a card\'s elements in the places they were given', async () => {
    const wrapper = await mountSection([{ type: 'card', part: { nodeId: 'c', title: 'Κάρτα', elements: [badge('σώμα')], footer: { nodeId: 'c-footer', elements: [badge('πόδι')] } } }])
    await vi.waitFor(() => expect(wrapper.text()).toContain('πόδι'))

    expect(wrapper.get('[data-slot="header"]').text()).toBe('Κάρτα')
    expect(wrapper.get('[data-slot="body"]').text()).toBe('σώμα')
    expect(wrapper.get('[data-slot="footer"]').text()).toBe('πόδι')
  })

  it('gives a grid its cells bare and its columns, and a list its items', async () => {
    const wrapper = await mountSection([
      { type: 'page_grid', part: { nodeId: 'g', columns: 4, elements: [badge('α'), badge('β')] } },
      { type: 'page_list', part: { nodeId: 'l', elements: [badge('γ'), badge('δ')] } },
    ])
    await vi.waitFor(() => expect(wrapper.text()).toContain('δ'))

    const grid = wrapper.findAll('div').find(node => node.classes().includes('lg:grid-cols-4'))!
    expect([...grid.element.children].map(child => child.textContent)).toEqual(['α', 'β'])
    expect(grid.classes()).not.toContain('lg:grid-cols-3')
    expect(wrapper.get('[role="list"]').findAll(':scope > [role="listitem"]').map(item => item.text())).toEqual(['γ', 'δ'])
  })

  it('joins the buttons of a group, in the size of the group and the look of the section', async () => {
    const wrapper = await mountSection([{ type: 'field_group', part: { nodeId: 'g', size: 'xs', elements: [button('Πρώτο'), button('Δεύτερο', { variant: 'outline' })] } }])
    await vi.waitFor(() => expect(wrapper.findAll('a').map(link => link.text())).toEqual(['Πρώτο', 'Δεύτερο']))

    const joined = wrapper.findAllComponents({ name: 'UButton' })
    expect(joined.map(link => [link.props('color'), link.props('variant'), link.props('size')])).toEqual([['primary', 'solid', 'xs'], ['primary', 'outline', 'xs']])
    expect(new Set(wrapper.findAll('a').map(({ element }) => element.parentElement)).size).toBe(1)
    // On a phone the labels are cut, never the page widened.
    expect([...wrapper.get('a').element.parentElement!.classList]).toEqual(expect.arrayContaining(['max-w-full', '*:min-w-0']))
  })

  it('stands the heading row where the elements stand', async () => {
    const rowOf = async (align?: 'center' | 'end') => {
      const wrapper = await mountSection([button('Αγορές')], { heading: 'Ενότητα', align })
      await vi.waitFor(() => expect(wrapper.find('a').exists()).toBe(true))
      return wrapper.get('h2').element.parentElement!.parentElement!.classList
    }

    expect([...await rowOf('center')]).toEqual(expect.arrayContaining(['items-center', 'text-center']))
    expect([...await rowOf('end')]).toEqual(expect.arrayContaining(['items-end', 'text-end']))
    expect([...await rowOf()]).toContain('items-start')
  })

  it('counts the avatars of a group that do not fit', async () => {
    const wrapper = await mountSection([{ type: 'avatar_group', part: { nodeId: 'g', max: 2, elements: ['ΑΑ', 'ΒΒ', 'ΓΓ', 'ΔΔ'].map(text => ({ type: 'avatar', part: { nodeId: text, text } })) } }])

    await vi.waitFor(() => expect(wrapper.findAll('[data-slot="fallback"]').map(node => node.text())).toEqual(['+2', 'ΒΒ', 'ΑΑ']))
  })

  it('sets a style on the part it was chosen for, over the design\'s own', async () => {
    const wrapper = await mountSection([{ type: 'card', part: { nodeId: 'c', title: 'Κάρτα', style: { root: { radius: 'none', background: 'muted' }, title: { textSize: 'xxl' } } } }])
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κάρτα'))

    expect(wrapper.get('[data-slot="root"]').classes()).toEqual(expect.arrayContaining(['rounded-none', 'bg-muted']))
    expect(wrapper.get('[data-slot="root"]').classes()).not.toContain('rounded-lg')
    expect(wrapper.get('[data-slot="title"]').classes()).toContain('text-4xl')
  })

  it('draws a person with their picture from the store\'s media, as one link', async () => {
    const wrapper = await mountSection([{ type: 'user', part: { nodeId: 'u', name: 'Άννα', description: 'Στο ταμείο', avatar: { src: picture('Η Άννα') }, to: '/about' } }])
    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))

    expect(wrapper.get('img').attributes('src')).toMatch(new RegExp(`^${PLATFORM_PATH}/media/shop_a/uploads/team/anna\\.jpg/`))
    expect(wrapper.get('img').attributes('alt')).toBe('Η Άννα')
    expect(wrapper.findAll('a').map(link => [link.attributes('href'), link.attributes('aria-label')])).toEqual([['/about', 'Άννα']])
  })

  it('draws a picture for each colour mode from the store\'s media', async () => {
    const wrapper = await mountSection([{ type: 'color_mode_image', part: { nodeId: 'p', light: picture('Μέρα'), dark: picture('Μέρα') } }])
    await vi.waitFor(() => expect(wrapper.findAll('img')).toHaveLength(2))

    for (const image of wrapper.findAll('img')) {
      expect(image.attributes('src')).toContain(`${PLATFORM_PATH}/media/shop_a/uploads/team/anna.jpg/`)
      expect(image.attributes()).toMatchObject({ alt: 'Μέρα', width: '1600' })
    }
    expect(wrapper.findAll('img').map(image => image.classes().find(name => /dark:/.test(name)))).toEqual(['dark:hidden', 'dark:block'])
  })

  it('draws the logos whole, each with its name', async () => {
    const wrapper = await mountSection([{ type: 'page_logos', part: { nodeId: 'p', title: 'Μάρκες', items: [{ nodeId: 'l1', src: picture('Από τη βιβλιοθήκη') }, { nodeId: 'l2', src: picture('x'), alt: 'Acme' }, { nodeId: 'l3' }] } }])
    await vi.waitFor(() => expect(wrapper.findAll('img')).toHaveLength(2))

    expect(wrapper.findAll('img').map(image => image.attributes('alt'))).toEqual(['Από τη βιβλιοθήκη', 'Acme'])
    expect(wrapper.get('img').classes()).toContain('object-contain')
  })

  it('says what a link is: a new tab, a paid one', async () => {
    const wrapper = await mountSection([{ type: 'link', part: { nodeId: 'k', label: 'Συνεργάτης', to: 'https://partner.example/', target: true, rel: true } }])
    await vi.waitFor(() => expect(wrapper.find('a').exists()).toBe(true))

    expect(wrapper.get('a').attributes()).toMatchObject({ href: 'https://partner.example/', target: '_blank', rel: 'sponsored noopener noreferrer' })
    expect(wrapper.get('a').text()).toBe('Συνεργάτης')
  })

  it('draws no link that leads nowhere, and is no band when that is all there is', async () => {
    const wrapper = await mountSection([
      { type: 'link', part: { nodeId: 'k', label: 'Χαμένο προϊόν' } },
      { type: 'link', part: { nodeId: 'q', to: '/products', elements: [badge('Χωρίς λόγια')] } },
      badge('ετικέτα'),
    ])
    await vi.waitFor(() => expect(wrapper.text()).toBe('ετικέτα'))
    expect(wrapper.findAll('a, button')).toHaveLength(0)

    const alone = await mountSection([{ type: 'link', part: { nodeId: 'k', label: 'Χαμένο προϊόν' } }])
    expect(alone.find('section').exists()).toBe(false)
  })

  it('makes a person a link only with a name to call it by', async () => {
    const wrapper = await mountSection([
      { type: 'user', part: { nodeId: 'u', description: 'Στο ταμείο', to: '/about' } },
      { type: 'user', part: { nodeId: 'v', name: 'Άννα', to: '/about' } },
    ])
    await vi.waitFor(() => expect(wrapper.text()).toContain('Άννα'))

    expect(wrapper.text()).toContain('Στο ταμείο')
    expect(wrapper.findAll('a').map(link => link.attributes('aria-label'))).toEqual(['Άννα'])
  })

  it('shows the picture there is in both colour modes, with its description', async () => {
    const wrapper = await mountSection([
      { type: 'color_mode_image', part: { nodeId: 'p', dark: picture('Νύχτα') } },
      { type: 'color_mode_avatar', part: { nodeId: 'a', light: picture('Μέρα') } },
    ])
    await vi.waitFor(() => expect(wrapper.findAll('img')).toHaveLength(4))

    expect(wrapper.findAll('img').map(image => image.attributes('alt'))).toEqual(['Νύχτα', 'Νύχτα', 'Μέρα', 'Μέρα'])
    for (const image of wrapper.findAll('img')) expect(image.attributes('src')).toContain('media/shop_a/uploads/team/anna.jpg')
  })

  it('gives a button everything a merchant set of it', async () => {
    const wrapper = await mountSection([button('Αγορές', { block: true, trailingIcon: 'i-lucide-zap', rel: true, style: { base: { radius: 'none' } } })])
    await vi.waitFor(() => expect(wrapper.find('a').exists()).toBe(true))

    expect(wrapper.get('a').classes()).toEqual(expect.arrayContaining(['w-full', 'rounded-none']))
    expect(wrapper.get('a').attributes('rel')).toContain('sponsored')
    expect(wrapper.find('[data-slot="trailingIcon"]').exists()).toBe(true)
  })

  it('takes a notice away when the visitor closes it', async () => {
    const wrapper = await mountSection([{ type: 'alert', part: { nodeId: 'n', title: 'Κλειστά', close: true, elements: [button('Ώρες')] } }])
    await vi.waitFor(() => expect(wrapper.find('[data-slot="close"]').exists()).toBe(true))
    expect(wrapper.get('[data-slot="actions"]').text()).toContain('Ώρες')

    await wrapper.get('[data-slot="close"]').trigger('click')

    expect(wrapper.text()).not.toContain('Κλειστά')
    // Nothing else was in it: no empty band is left.
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('takes away with a closed notice the card that held nothing else, and leaves the rest', async () => {
    const notice = (nodeId: string): ElementItem => ({ type: 'alert', part: { nodeId, title: `Κλειστά ${nodeId}`, close: true } })
    const wrapper = await mountSection([{ type: 'card', part: { nodeId: 'c', elements: [notice('α')] } }, notice('β'), badge('μένει')])
    await vi.waitFor(() => expect(wrapper.findAll('[data-slot="close"]')).toHaveLength(2))

    await wrapper.get('[data-slot="close"]').trigger('click')

    expect(wrapper.find('[data-slot="body"]').exists()).toBe(false)
    expect(wrapper.get('section').text()).toBe('Κλειστά βμένει')
  })

  it('keeps a notice on the editor\'s preview when its closing button is pressed', async () => {
    const wrapper = await mountSection([{ type: 'alert', part: { nodeId: 'n', title: 'Κλειστά', close: true } }], {}, true)
    await vi.waitFor(() => expect(wrapper.find('[data-slot="close"]').exists()).toBe(true))
    await wrapper.get('[data-slot="close"]').trigger('click')

    expect(wrapper.text()).toContain('Κλειστά')
  })

  it('moves the level of every title when one over it is added or taken out', async () => {
    const card = (title: string | undefined, elements: ElementItem[] = []): ElementItem => ({ type: 'card', part: { nodeId: 'έξω', title, elements } })
    const inner: ElementItem = { type: 'card', part: { nodeId: 'μέσα', title: 'Μέσα' } }
    const props = shallowRef<Record<string, unknown>>({ elements: [card('Έξω', [inner])] })
    const wrapper = await mountSuspended(defineComponent({ setup: () => () => h(FreeSection, props.value) }), { route: false })
    const headings = () => wrapper.findAll('h2, h3, h4, h5').map(node => `${node.element.tagName} ${node.text()}`)
    await vi.waitFor(() => expect(headings()).toEqual(['H2 Έξω', 'H3 Μέσα']))

    props.value = { heading: 'Ενότητα', elements: [card('Έξω', [inner])] }
    await nextTick()
    expect(headings()).toEqual(['H2 Ενότητα', 'H3 Έξω', 'H4 Μέσα'])

    props.value = { heading: 'Ενότητα', elements: [card(undefined, [inner])] }
    await nextTick()
    expect(headings()).toEqual(['H2 Ενότητα', 'H3 Μέσα'])
  })

  it('draws a message with its words', async () => {
    const wrapper = await mountSection([{ type: 'chat_message', part: { nodeId: 'm', parts: 'Πότε έρχεται;', side: 'right' } }])

    await vi.waitFor(() => expect(wrapper.get('article').text()).toBe('Πότε έρχεται;'))
  })

  it('leaves room under a message only for its buttons', async () => {
    const roomOf = async (elements: ElementItem[]) => {
      const wrapper = await mountSection([{ type: 'chat_message', part: { nodeId: 'm', parts: 'Πότε έρχεται;', elements } }])
      await vi.waitFor(() => expect(wrapper.find('[data-slot="container"]').exists()).toBe(true))
      return wrapper.get('[data-slot="container"]').classes().filter(name => name.startsWith('pb-'))
    }

    expect(await roomOf([])).toEqual(['pb-0'])
    // One that leads nowhere is not drawn.
    expect(await roomOf([button('Χαμένο', { to: undefined })])).toEqual(['pb-0'])
    expect(await roomOf([button('Αγορές')])).toEqual(['pb-8'])
  })

  it('leaves out what has nothing to show, and is no band when that is all there is', async () => {
    const some = await mountSection([{ type: 'badge', part: { nodeId: 'a' } }, badge('b')])
    await vi.waitFor(() => expect(some.text()).toBe('b'))

    const none = await mountSection([{ type: 'badge', part: { nodeId: 'a' } }, { type: 'card', part: { nodeId: 'c' } }])
    expect(none.find('section').exists()).toBe(false)
  })

  it('shows on the editor\'s preview what has nothing yet, marked to be picked', async () => {
    const wrapper = await mountSection([{ type: 'badge', part: { nodeId: 'a' } }, { type: 'card', part: { nodeId: 'c' } }, badge('b')], {}, true)

    await vi.waitFor(() => expect(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual(['a', 'c', 'b']))
    expect(wrapper.text()).toContain('Κενό στοιχείο')
  })

  it('shows on the editor\'s preview the shape of an element that is just added, each empty part to be picked', async () => {
    const column = (nodeId: string, place: number) => ({ nodeId, place })
    const table = await mountSection([{ type: 'table', part: { nodeId: 't', columns: [column('k1', 0), column('k2', 1)], data: [column('r1', 0)] } }], {}, true)
    await vi.waitFor(() => expect(table.findAll('th')).toHaveLength(2))
    const grid = await mountSection([{ type: 'page_grid', part: { nodeId: 'g', elements: ['c1', 'c2'].map(nodeId => ({ type: 'card', part: { nodeId, elements: [{ type: 'text', part: { nodeId: `${nodeId}-text` } }] } })) } }], {}, true)
    await vi.waitFor(() => expect(grid.findAll('[data-slot="body"]')).toHaveLength(2))
    // One drawn from numbers has no shape without them.
    const chart = await mountSection([{ type: 'chart', part: { nodeId: 'c', categories: [column('s', 0)], data: [column('p', 0)] } }], {}, true)
    await vi.waitFor(() => expect(chart.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual(['c']))

    const marked = (wrapper: typeof table) => new Set(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)))
    expect([marked(table), marked(grid)]).toEqual([new Set(['t', 'k1', 'k2', 'r1']), new Set(['g', 'c1', 'c1-text', 'c2', 'c2-text'])])
  })

  it('leaves off the shop an element that is just added', async () => {
    const wrapper = await mountSection([{ type: 'page_grid', part: { nodeId: 'g', elements: [{ type: 'card', part: { nodeId: 'c', elements: [{ type: 'text', part: { nodeId: 'x' } }] } }] } }, { type: 'table', part: { nodeId: 't', columns: [{ nodeId: 'k', place: 0 }], data: [{ nodeId: 'r', place: 0 }] } }])
    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('marks a card\'s places and a logo without a picture on the editor\'s preview, to be picked', async () => {
    const markOf = (node: Element) => node.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)
    const wrapper = await mountSection([
      { type: 'card', part: { nodeId: 'c', footer: { nodeId: 'c-footer', elements: [badge('πόδι')] } } },
      { type: 'page_logos', part: { nodeId: 'p', items: [{ nodeId: 'l1', src: picture('Acme') }, { nodeId: 'l2' }] } },
    ], {}, true)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Κενό στοιχείο'))

    expect(markOf(wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="πόδι"]`).element.parentElement!)).toBe('c-footer')
    expect(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}^="l"]`).map(node => [node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE), node.element.tagName])).toEqual([['l1', 'IMG'], ['l2', 'SPAN']])
  })

  it('shows on the editor\'s preview a section with nothing in it', async () => {
    const wrapper = await mountSection([], {}, true)

    await vi.waitFor(() => expect(wrapper.text()).toContain('Κενό στοιχείο'))
  })
})
