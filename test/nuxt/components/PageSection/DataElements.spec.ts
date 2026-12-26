import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import FreeSection from '~/components/PageSection/FreeSection.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** The elements that show data a merchant typed, and the ones that move. */
const badge = (nodeId: string): ElementItem => ({ type: 'badge', part: { nodeId, label: nodeId } })
const link = (nodeId: string): ElementItem => ({ type: 'link', part: { nodeId, label: nodeId, to: '/products' } })
const EMPTY = 'Κενό στοιχείο: πάτησέ το για να το συμπληρώσεις'

async function mountElement(type: string, part: Partial<UiPart>, canvas = false) {
  surface.current = canvas ? 'canvas' : null
  return mountSuspended(defineComponent({
    setup() {
      provideClosedElements()
      if (canvas) provideBuilderMark()
      return () => h(UApp, null, { default: () => h(FreeSection, { elements: [{ type, part: { nodeId: 'e', ...part } }] }) })
    },
  }), { route: false })
}
type Mounted = Awaited<ReturnType<typeof mountElement>>
const drawn = (wrapper: Mounted, selector: string) => vi.waitFor(() => expect(wrapper.find(selector).exists()).toBe(true))
const grid = (wrapper: Mounted) => wrapper.findAll('tr').map(row => row.findAll('th, td').map(cell => cell.text())).filter(cells => cells.length > 0)
const marks = (wrapper: Mounted) => new Set(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)))

beforeEach(() => {
  useRuntimeConfig().public.mediaStreamPath = 'https://assets.platform.test/media_stream-image'
  setTenant({ schemaName: 'test', assetsDomain: '' })
})

describe('a table', () => {
  const COLUMNS = [{ nodeId: 'k1', place: 0, label: 'Μέγεθος' }, { nodeId: 'k3', place: 2, label: 'Στήθος', align: 'end' }]
  const ROWS = [{ nodeId: 'r1', place: 0, cells: { c1: 'S', c2: 'κρυφό', c3: '92' } }, { nodeId: 'r2', place: 1, cells: { c1: '=1+1', c3: '<b>96</b>' } }, { nodeId: 'r3', place: 2 }]

  it('puts each text under the column of its place, a hidden one counted, and draws what was typed as it was typed', async () => {
    const wrapper = await mountElement('table', { caption: 'Μετρήσεις', columns: COLUMNS, data: ROWS })
    await drawn(wrapper, 'table')

    expect(grid(wrapper)).toEqual([['Μέγεθος', 'Στήθος'], ['S', '92'], ['=1+1', '<b>96</b>']])
    expect(wrapper.get('caption').text()).toBe('Μετρήσεις')
    expect(wrapper.findAll('td').map(cell => cell.classes().includes('text-end'))).toEqual([false, true, false, true])
    expect(wrapper.find('b').exists()).toBe(false)
  })

  it.each([['no column', { columns: [{ nodeId: 'k', place: 0 }], data: ROWS }], ['no row', { columns: COLUMNS, data: [{ nodeId: 'r', place: 0, cells: {} }] }]])('is not drawn with %s', async (_, part) => {
    expect((await mountElement('table', part)).find('section').exists()).toBe(false)
  })

  it('notes a row with no text on the editor\'s preview, where each column and row can be picked', async () => {
    const wrapper = await mountElement('table', { columns: COLUMNS, data: ROWS }, true)
    await drawn(wrapper, 'table')

    expect(grid(wrapper).at(-1)).toEqual([EMPTY, ''])
    expect([...marks(wrapper)].toSorted()).toEqual(['e', 'k1', 'k3', 'r1', 'r2', 'r3'])
  })
})

describe('a chart', () => {
  const SERIES = [{ nodeId: 's1', place: 0, label: 'Πωλήσεις' }, { nodeId: 's2', place: 1, label: 'Επιστροφές', color: 'error' }]
  const POINTS = [{ nodeId: 'p1', place: 0, label: 'Ιαν', values: { v1: 1234.5, v2: 0 } }, { nodeId: 'p2', place: 1, label: 'Ιαν', values: { v1: -3 } }, { nodeId: 'p3', place: 2, label: 'Χωρίς' }]

  it('says its numbers as a table, written as the store\'s language writes them', async () => {
    const wrapper = await mountElement('chart', { categories: SERIES, data: POINTS })
    await drawn(wrapper, 'details')

    expect(wrapper.get('summary').text()).toBe('Δείτε τους αριθμούς')
    expect(grid(wrapper)).toEqual([['', 'Πωλήσεις', 'Επιστροφές'], ['Ιαν', '1.234,5', '0'], ['Ιαν', '-3', '–']])
  })

  it('draws two points of one name apart', async () => {
    const wrapper = await mountElement('chart', { type: 'bar', categories: SERIES, data: POINTS })
    await drawn(wrapper, 'details')
    const names = (wrapper.findComponent({ name: 'UChart' }).props('data') as { name: string }[]).map(({ name }) => name)
    expect([names.length, new Set(names).size]).toEqual([2, 2])
  })

  it('shows one series alone in a ring', async () => {
    const wrapper = await mountElement('chart', { type: 'donut', ariaLabel: 'Ανά μήνα', categories: SERIES, data: POINTS })
    await drawn(wrapper, 'details')

    const chart = wrapper.findComponent({ name: 'UChart' })
    // A part of less than nothing has no place in a ring: it is in the table alone.
    expect((chart.props('data') as { v1: number }[]).map(({ v1 }) => v1)).toEqual([1234.5])
    expect((chart.props('categories') as { key: string }[]).map(({ key }) => key)).toEqual(['v1'])
    expect(chart.props('ariaLabel')).toBe('Ανά μήνα')
  })

  it('is not drawn without a number', async () => {
    expect((await mountElement('chart', { categories: SERIES, data: [{ nodeId: 'p', place: 0, label: 'Ιαν' }] })).find('section').exists()).toBe(false)
  })
})

describe('a tree', () => {
  const ITEMS = [
    { nodeId: 't1', label: 'Οδηγός', defaultExpanded: true, children: [{ nodeId: 't2', label: 'Μεγέθη', to: '/products' }, { nodeId: 't3', label: 'Χωρίς σελίδα' }, { nodeId: 't4', to: '/products' }] },
    { nodeId: 't5', label: 'Κλειστό', children: [{ nodeId: 't6', label: 'Μέσα' }] },
  ]

  it('opens a name that holds others, links one that leads somewhere, and makes no button of the rest', async () => {
    const wrapper = await mountElement('tree', { items: ITEMS, label: 'Περιεχόμενα' })
    await drawn(wrapper, '[role="tree"]')
    const names = () => wrapper.findAll('[role="treeitem"]').map(({ element }) => [element.tagName, element.textContent.trim()])

    expect(wrapper.get('[role="tree"]').attributes('aria-label')).toBe('Περιεχόμενα')
    expect(names()).toEqual([['BUTTON', 'Οδηγός'], ['A', 'Μεγέθη'], ['DIV', 'Χωρίς σελίδα'], ['BUTTON', 'Κλειστό']])
    expect(wrapper.get('a').attributes('href')).toBe('/products')

    await wrapper.findAll('button').at(-1)!.trigger('click')
    expect(names().at(-1)).toEqual(['DIV', 'Μέσα'])
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(0)
  })

  it('is open whole on the editor\'s preview, each name to be picked', async () => {
    const wrapper = await mountElement('tree', { items: ITEMS }, true)
    await drawn(wrapper, '[role="tree"]')
    expect([...marks(wrapper)].toSorted()).toEqual(['e', 't1', 't2', 't3', 't4', 't5', 't6'])
  })
})

describe('the bars', () => {
  it('say their name and number, a zero too, and need both', async () => {
    const wrapper = await mountElement('progress', { label: 'Συγκεντρώθηκε', modelValue: 0 })
    await drawn(wrapper, '[role="progressbar"]')
    expect(wrapper.get('p').text()).toBe('Συγκεντρώθηκε0%')
    expect(wrapper.get('[role="progressbar"]').attributes('aria-label')).toBe('Συγκεντρώθηκε')

    expect((await mountElement('progress', { label: 'Συγκεντρώθηκε' })).find('section').exists()).toBe(false)
  })

  it('share out a whole, each part with its name and share', async () => {
    const wrapper = await mountElement('progress_group', { max: 200, items: [{ nodeId: 'a', label: 'Βαμβάκι', value: 150 }, { nodeId: 'b', label: 'Ελαστάνη', value: 50 }, { nodeId: 'c', label: 'Χωρίς' }] })
    await drawn(wrapper, 'li')
    expect(wrapper.findAll('li').map(item => item.text())).toEqual(['Βαμβάκι75%', 'Ελαστάνη25%'])
  })
})

describe('what moves by itself', () => {
  it.each([
    ['marquee', { elements: [link('Προσφορές'), badge('Νέα')] }],
    ['page_logos', { marquee: true, items: [{ nodeId: 'l', src: makeResolvedImage('media/shop_a/uploads/acme.jpg', 'Acme') }] }],
  ])('a moving %s is met once by a screen reader and the keyboard, and stops at a press', async (type, part) => {
    const wrapper = await mountElement(type, part)
    await vi.waitFor(() => expect(wrapper.findAll('[data-slot="content"] > [aria-hidden="true"]')).toHaveLength(3))
    const contents = wrapper.findAll('[data-slot="content"]')
    expect(contents.map(({ element }) => element.firstElementChild!.getAttribute('aria-hidden'))).toEqual([null, 'true', 'true', 'true'])
    await vi.waitFor(() => expect(wrapper.findAll('[data-slot="content"] a').map(({ element }) => (element as HTMLElement).tabIndex)).toEqual(type === 'marquee' ? [0, -1, -1, -1] : []))
    // Once started, a press on a copy works too.
    expect(wrapper.findAll('[inert]')).toHaveLength(0)

    const button = wrapper.findAll('button').find(node => node.text() === 'Παύση')!
    const still = () => contents[0]!.classes().includes('[animation-play-state:paused]!')
    expect(still()).toBe(false)
    await button.trigger('click')
    expect([still(), button.text()]).toEqual([true, 'Συνέχεια'])
  })

  it('a carousel moves only when asked to, stops for good at a press in it, and always has a way to move it', async () => {
    const slides = { elements: [badge('Ένα'), badge('Δύο')] }
    const plain = await mountElement('carousel', { ...slides, arrows: false })
    await drawn(plain, '[data-slot="arrows"]')
    expect(plain.text()).not.toContain('Παύση')

    const moving = await mountElement('carousel', { ...slides, autoplay: true, label: 'Φωτογραφίες' })
    await vi.waitFor(() => expect(moving.text()).toContain('Παύση'))
    const carousel = () => moving.findComponent({ name: 'UCarousel' })
    expect(carousel().attributes('aria-label')).toBe('Φωτογραφίες')
    expect(carousel().props('autoplay')).toMatchObject({ stopOnMouseEnter: true })
    await carousel().trigger('pointerdown')
    expect(carousel().props('autoplay')).toBe(false)
    expect(moving.text()).toContain('Συνέχεια')
  })

  it('stands still on the editor\'s preview', async () => {
    const wrapper = await mountElement('marquee', { elements: [badge('Νέα')] }, true)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Συνέχεια'))
  })
})
