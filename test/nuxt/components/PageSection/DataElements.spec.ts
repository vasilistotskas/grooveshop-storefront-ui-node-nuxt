import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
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
const EMPTY = 'Κενό στοιχείο: πατήστε το για να το συμπληρώσετε'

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

    expect(grid(wrapper).at(-1)).toEqual(['Κενή γραμμή', ''])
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

  it('stands under its title, where it has one', async () => {
    const titled = await mountElement('chart', { ariaLabel: 'Πωλήσεις ανά μήνα', categories: SERIES, data: POINTS })
    await drawn(titled, 'details')
    expect(titled.get('section p').text()).toBe('Πωλήσεις ανά μήνα')
    const plain = await mountElement('chart', { categories: SERIES, data: POINTS })
    await drawn(plain, 'details')
    expect(plain.find('section p').exists()).toBe(false)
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

  it.each([['line', undefined], ['area', 'area']])('draws a number that stands alone as a dot, in a chart of type %s', async (_, type) => {
    const drawnAs = async (values: (Record<string, number> | undefined)[]) => {
      const wrapper = await mountElement('chart', { type, categories: SERIES, data: values.map((values, place) => ({ nodeId: `p${place}`, place, label: `${place}`, values })) })
      await drawn(wrapper, 'details')
      const chart = wrapper.findComponent({ name: 'UChart' })
      return [chart.props('type'), chart.props('points')]
    }
    const joined = [type ?? 'line', false]
    expect(await drawnAs([{ v1: 1 }])).toEqual(['line', true])
    // The second series has two numbers with none between them.
    expect(await drawnAs([{ v1: 1, v2: 5 }, { v1: 2 }, { v1: 3, v2: 6 }])).toEqual(['line', true])
    expect(await drawnAs([{ v1: 1 }, { v1: 2 }])).toEqual(joined)
  })

  it('of type ring is not drawn when nothing in it is more than zero, and is a note on the editor\'s preview', async () => {
    const part = { type: 'donut', categories: SERIES, data: [{ nodeId: 'p1', place: 0, label: 'Ιαν', values: { v1: 0, v2: 9 } }, { nodeId: 'p2', place: 1, label: 'Φεβ', values: { v1: -2 } }] }
    expect((await mountElement('chart', part)).find('section').exists()).toBe(false)

    const canvas = await mountElement('chart', part, true)
    await vi.waitFor(() => expect(canvas.text()).toContain(EMPTY))
    expect(canvas.findComponent({ name: 'UChart' }).exists()).toBe(false)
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

  it('keeps what is in a closed level in the page, hidden, and opens it for the browser\'s own search', async () => {
    const wrapper = await mountElement('tree', { items: [{ nodeId: 't1', label: 'Οδηγός', children: [{ nodeId: 't2', label: 'Μεγέθη', children: [{ nodeId: 't3', label: 'Ρούχα', to: '/products' }] }] }] })
    await drawn(wrapper, '[role="tree"]')
    const closed = () => wrapper.findAll('ul[hidden]')

    expect(closed().map(level => [level.attributes('hidden'), level.text()])).toEqual([['until-found', 'ΜεγέθηΡούχα'], ['until-found', 'Ρούχα']])
    expect(wrapper.get('ul[hidden] a').attributes('href')).toBe('/products')
    expect(wrapper.findAll('[role="treeitem"]')).toHaveLength(1)

    // The browser asks the inner level first, then the one around it.
    for (const level of closed().toReversed()) level.element.dispatchEvent(new Event('beforematch', { bubbles: true }))
    await nextTick()
    expect(wrapper.findAll('[role="treeitem"]').map(item => item.text())).toEqual(['Οδηγός', 'Μεγέθη', 'Ρούχα'])
    expect(closed()).toHaveLength(0)
  })

  it.each(['Enter', ' '])('follows a link at the key "%s"', async (key) => {
    const wrapper = await mountElement('tree', { items: ITEMS })
    await drawn(wrapper, '[role="tree"]')
    const followed = vi.fn((event: Event) => event.preventDefault())
    const link = wrapper.get('a')
    link.element.addEventListener('click', followed)

    await link.trigger('keydown', { key })
    expect(followed).toHaveBeenCalledTimes(1)
    await wrapper.findAll('[role="treeitem"]')[2]!.trigger('keydown', { key })
    expect(followed).toHaveBeenCalledTimes(1)
  })

  it.each(['Enter', ' '])('opens and closes a level at the key "%s"', async (key) => {
    const wrapper = await mountElement('tree', { items: ITEMS })
    await drawn(wrapper, '[role="tree"]')
    const level = () => wrapper.findAll('[role="treeitem"]').find(item => item.text() === 'Κλειστό')!
    const seen = []
    for (let press = 0; press < 2; press++) {
      await level().trigger('keydown', { key })
      seen.push(level().attributes('aria-expanded'))
    }
    expect(seen).toEqual(['true', 'false'])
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
    // The row's class never changes: hydration would keep the server's. The box above it says that it is stopped.
    expect(contents[0]!.classes()).toContain('group-data-paused/moving:[animation-play-state:paused]!')
    const still = () => contents[0]!.element.closest('.group\\/moving')!.hasAttribute('data-paused')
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

  it.each(['autoplay', 'autoScroll'])('a carousel stands still for who asked for less motion, %s too', async (setting) => {
    const matches = vi.spyOn(window, 'matchMedia').mockImplementation(query => Object.assign(new EventTarget(), { matches: query.includes('reduce'), media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn() }))
    try {
      const wrapper = await mountElement('carousel', { elements: [badge('Ένα'), badge('Δύο')], [setting]: true })
      await drawn(wrapper, '[data-slot="arrows"]')
      expect(wrapper.findComponent({ name: 'UCarousel' }).props(setting)).toBe(false)
    }
    finally {
      matches.mockRestore()
    }
  })

  it('a carousel of one slide has nothing to move it, and does not move', async () => {
    const wrapper = await mountElement('carousel', { elements: [badge('Ένα')], dots: true, autoplay: true })
    await drawn(wrapper, '[data-slot="viewport"]')
    expect([wrapper.find('[data-slot="controls"]').exists(), wrapper.text()]).toEqual([false, 'Ένα'])
  })

  it('an arrow key pressed in a slide stays there, and stops a carousel that moves', async () => {
    const wrapper = await mountElement('carousel', { elements: [link('Ένα'), link('Δύο')], autoplay: true })
    await vi.waitFor(() => expect(wrapper.text()).toContain('Παύση'))
    const carousel = wrapper.getComponent({ name: 'UCarousel' })
    const heard = vi.fn()
    carousel.element.addEventListener('keydown', heard)
    await wrapper.get('a').trigger('keydown', { key: 'ArrowRight' })
    expect([heard.mock.calls.length, wrapper.text().includes('Συνέχεια')]).toEqual([0, true])
  })

  it('stands still on the editor\'s preview', async () => {
    const wrapper = await mountElement('marquee', { elements: [badge('Νέα')] }, true)
    await vi.waitFor(() => expect(wrapper.text()).toContain('Συνέχεια'))
  })
})
