import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import FreeSection from '~/components/PageSection/FreeSection.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import { setTenant } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** The elements drawn from a list of items: tabs, an accordion, steps, a timeline. */
const badge = (nodeId: string, label = nodeId): ElementItem => ({ type: 'badge', part: { nodeId, label } })
const notice = (nodeId: string): ElementItem => ({ type: 'alert', part: { nodeId, title: `Κλειστά ${nodeId}`, close: true } })
const EMPTY = 'Κενό στοιχείο: πατήστε το για να το συμπληρώσετε'

async function mountElement(type: string, items: UiPart[], part: Partial<UiPart> = {}, canvas = false) {
  surface.current = canvas ? 'canvas' : null
  if (canvas) useBuilderCanvasSelection().value = null
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      provideClosedElements()
      if (canvas) provideBuilderMark()
      return () => h(FreeSection, { elements: [{ type, part: { nodeId: 'list', items, ...part } }] })
    },
  }), { route: false })
  await vi.waitFor(() => expect(wrapper.findAll('section *').length === 0 || wrapper.find('.\\@container [data-slot="root"]').exists() || wrapper.text().includes(EMPTY)).toBe(true))
  return wrapper
}
type Mounted = Awaited<ReturnType<typeof mountElement>>

const tabs = (wrapper: Mounted) => wrapper.findAll('[role="tab"]').map(tab => [tab.text(), tab.attributes('aria-selected')])
const seen = (wrapper: Mounted, selector: string) => wrapper.findAll(selector).filter(node => node.attributes('hidden') === undefined).map(node => node.text())
const steps = (wrapper: Mounted) => wrapper.findAll('[data-slot="content"] > div').filter(node => node.attributes('hidden') === undefined).map(node => node.text())

beforeEach(() => {
  setTenant({ schemaName: 'test', assetsDomain: '' })
})

describe('tabs', () => {
  const ITEMS: UiPart[] = [
    { nodeId: 't1', label: 'Υλικά', content: 'Βαμβάκι', badge: 'Νέο', icon: 'i-lucide-star' },
    { nodeId: 't2', label: 'Μεγέθη', elements: [badge('Από S έως XL')] },
  ]

  it('names each tab, and shows the text and the elements of the open one, the rest hidden in the page', async () => {
    const wrapper = await mountElement('tabs', ITEMS)
    expect(tabs(wrapper)).toEqual([['ΥλικάΝέο', 'true'], ['Μεγέθη', 'false']])
    expect(seen(wrapper, '[role="tabpanel"]')).toEqual(['Βαμβάκι'])
    expect(wrapper.findAll('[role="tabpanel"]').map(panel => panel.text())).toEqual(['Βαμβάκι', 'Από S έως XL'])

    await wrapper.findAll('[role="tab"]')[1]!.trigger('mousedown', { button: 0 })
    expect(seen(wrapper, '[role="tabpanel"]')).toEqual(['Από S έως XL'])
  })

  it('opens at the one the merchant chose, by its place among all, and at the first where that one is not drawn', async () => {
    const half: UiPart = { nodeId: 't0', label: 'Χωρίς κείμενο' }
    expect(tabs(await mountElement('tabs', [half, ...ITEMS], { defaultValue: 3 }))).toEqual([['ΥλικάΝέο', 'false'], ['Μεγέθη', 'true']])
    expect(tabs(await mountElement('tabs', [half, ...ITEMS], { defaultValue: 1 }))).toEqual([['ΥλικάΝέο', 'true'], ['Μεγέθη', 'false']])
    expect(tabs(await mountElement('tabs', ITEMS, { defaultValue: 9 }))).toEqual([['ΥλικάΝέο', 'true'], ['Μεγέθη', 'false']])
  })

  it('leaves out a tab with no name or nothing in it, and is no band when that is all there is', async () => {
    const half: UiPart[] = [{ nodeId: 'a', label: 'Άδεια' }, { nodeId: 'b', content: 'Ανώνυμη' }, { nodeId: 'c', label: 'Χαμένο', elements: [{ type: 'link', part: { nodeId: 'k', label: 'Πουθενά' } }] }]
    expect(tabs(await mountElement('tabs', [...half, ITEMS[0]!]))).toEqual([['ΥλικάΝέο', 'true']])
    expect((await mountElement('tabs', half)).find('section').exists()).toBe(false)
  })

  it('opens another tab when the one that is open held only a notice its visitor closed', async () => {
    const wrapper = await mountElement('tabs', [ITEMS[0]!, { nodeId: 'n', label: 'Ωράριο', elements: [notice('α')] }], { defaultValue: 2 })
    await vi.waitFor(() => expect(wrapper.find('[data-slot="close"]').exists()).toBe(true))
    await wrapper.get('[data-slot="close"]').trigger('click')

    expect(tabs(wrapper)).toEqual([['ΥλικάΝέο', 'true']])
    expect(seen(wrapper, '[role="tabpanel"]')).toEqual(['Βαμβάκι'])
  })
})

describe('an accordion', () => {
  const ITEMS: UiPart[] = [{ nodeId: 'a1', label: 'Πλύσιμο', content: 'Στους 30' }, { nodeId: 'a2', label: 'Επιστροφές', elements: [badge('14 ημέρες')] }]
  const opened = (wrapper: Mounted) => wrapper.findAll('[data-slot="trigger"]').filter(trigger => trigger.attributes('aria-expanded') === 'true').map(trigger => trigger.text())

  it('starts closed, opens one at a time, and closes again', async () => {
    const wrapper = await mountElement('accordion', ITEMS)
    expect(opened(wrapper)).toEqual([])
    expect(wrapper.text()).toContain('14 ημέρες')

    const [first, second] = wrapper.findAll('[data-slot="trigger"]')
    await first!.trigger('click')
    expect(opened(wrapper)).toEqual(['Πλύσιμο'])
    await second!.trigger('click')
    expect(opened(wrapper)).toEqual(['Επιστροφές'])
    await second!.trigger('click')
    expect(opened(wrapper)).toEqual([])
  })

  it('keeps several open where the merchant lets it, from the one it starts with', async () => {
    const wrapper = await mountElement('accordion', ITEMS, { type: 'multiple', defaultValue: 2 })
    expect(opened(wrapper)).toEqual(['Επιστροφές'])
    await wrapper.get('[data-slot="trigger"]').trigger('click')
    expect(opened(wrapper)).toEqual(['Πλύσιμο', 'Επιστροφές'])
  })

  it('keeps the open one open where it may not close', async () => {
    const wrapper = await mountElement('accordion', ITEMS, { collapsible: false, defaultValue: 1 })
    await wrapper.get('[data-slot="trigger"]').trigger('click')
    expect(opened(wrapper)).toEqual(['Πλύσιμο'])
  })
})

describe('steps', () => {
  const PLAIN: UiPart[] = [{ nodeId: 's1', title: 'Διαλέγετε', description: 'Από όλα' }, { nodeId: 's2', title: 'Πληρώνετε' }, { nodeId: 's3', title: 'Παραλαμβάνετε' }]
  const FULL: UiPart[] = PLAIN.map((step, index) => ({ ...step, ...(index > 0 && { content: `Κείμενο ${index + 1}` }) }))

  it('are no buttons to press where none holds anything', async () => {
    const wrapper = await mountElement('stepper', PLAIN)
    expect(wrapper.findAll('[data-slot="title"]').map(title => title.text())).toEqual(['1. Διαλέγετε', '2. Πληρώνετε', '3. Παραλαμβάνετε'])
    expect(wrapper.findAll('button').map(button => button.attributes('disabled') !== undefined)).toEqual([true, true, true])
    expect(wrapper.find('.sr-only[role="status"]').exists()).toBe(false)
  })

  it('open in any order, say which is open in the page\'s language, and keep the rest in the page', async () => {
    const wrapper = await mountElement('stepper', FULL)
    expect(wrapper.text()).toContain('Κείμενο 3')
    await wrapper.findAll('button')[2]!.trigger('mousedown', { button: 0 })

    expect(steps(wrapper)).toEqual(['Κείμενο 3'])
    expect(wrapper.get('.sr-only[role="status"]').text()).toBe('Βήμα 3 από 3: Παραλαμβάνετε')
  })

  it('are called by the number in their circle too, unless an icon stands there', async () => {
    const wrapper = await mountElement('stepper', [FULL[0]!, { ...FULL[1]!, icon: 'i-lucide-star' }])
    expect(wrapper.findAll('[data-slot="indicator"]').map(circle => circle.text())).toEqual(['1', ''])
    expect(wrapper.findAll('[data-slot="title"]').map(title => title.text())).toEqual(['1. Διαλέγετε', 'Πληρώνετε'])
  })

  it('open in order alone where the merchant asks for it', async () => {
    const wrapper = await mountElement('stepper', FULL, { linear: true })
    expect(wrapper.findAll('button').map(button => button.attributes('disabled') !== undefined)).toEqual([false, false, true])
  })

  it('open at a press on their words, but not one that is off or not yet reached', async () => {
    const press = async (part: Partial<UiPart>, at: number, items = FULL) => {
      const wrapper = await mountElement('stepper', items, part)
      await wrapper.findAll('[data-slot="wrapper"]')[at]!.trigger('click')
      return steps(wrapper)
    }
    expect(await press({}, 2)).toEqual(['Κείμενο 3'])
    // The first holds nothing, so what is open is empty.
    expect(await press({ linear: true }, 2)).toEqual([''])
    expect(await press({}, 2, FULL.map((step, at) => ({ ...step, disabled: at === 2 })))).toEqual([''])
  })

  it('stand one under the other when they are too many for a row', async () => {
    const many = (count: number) => Array.from({ length: count }, (_, index) => ({ nodeId: `s${index}`, title: `Βήμα ${index}` }))
    const directionOf = async (count: number) => (await mountElement('stepper', many(count))).get('[data-slot="root"]').attributes('data-orientation')
    expect([await directionOf(8), await directionOf(9)]).toEqual(['horizontal', 'vertical'])
  })
})

describe('a timeline', () => {
  const ITEMS: UiPart[] = [{ nodeId: 'm1', date: '2019', title: 'Ανοίξαμε' }, { nodeId: 'm2', date: '2024', title: 'Μετακομίσαμε', description: 'Στο κέντρο', elements: [badge('Νέος χώρος')] }, { nodeId: 'm3' }]

  it('shows each moment that says something, with its elements, and colours the ones up to the current one', async () => {
    const wrapper = await mountElement('timeline', ITEMS, { defaultValue: 2 })
    expect(wrapper.findAll('[data-slot="item"]').map(item => [item.text(), item.attributes('data-state')])).toEqual([['2019Ανοίξαμε', 'completed'], ['2024ΜετακομίσαμεΣτο κέντροΝέος χώρος', 'active']])
    expect((await mountElement('timeline', ITEMS)).findAll('[data-state]')).toHaveLength(0)
  })
})

describe('what is written in an item', () => {
  it('keeps its lines', async () => {
    const wrapper = await mountElement('accordion', [{ nodeId: 'a', label: 'Επιστροφές', content: 'Πρώτα.\nΜετά.\n\nΤέλος.' }], { defaultValue: 1 })
    expect(wrapper.get('p').classes()).toContain('whitespace-pre-line')
    expect(wrapper.get('p').element.textContent).toBe('Πρώτα.\nΜετά.\n\nΤέλος.')
  })

  it.each([[{ title: 'Μετακομίσαμε', date: '2024' }, 'Μετακομίσαμε'], [{ date: '2024' }, '2024']])('says which moment a timeline is at, by %j', async (current, said) => {
    const wrapper = await mountElement('timeline', [{ nodeId: 'm1', title: 'Ανοίξαμε' }, { nodeId: 'm2', ...current }], { defaultValue: 2 })
    expect(wrapper.findAll('[aria-current]').map(node => node.text())).toEqual([said])
    expect((await mountElement('timeline', [{ nodeId: 'm1', title: 'Ανοίξαμε' }])).find('[aria-current]').exists()).toBe(false)
  })
})

describe('on the editor\'s preview', () => {
  const pick = async (node: string) => {
    useBuilderCanvasSelection().value = { node }
    await nextTick()
  }

  it('notes what a tab lacks, its name or what is in it', async () => {
    const wrapper = await mountElement('tabs', [{ nodeId: 't1', label: 'Υλικά', content: 'Βαμβάκι' }, { nodeId: 't2', label: 'Άδεια' }, { nodeId: 't3', content: 'Ανώνυμη' }], {}, true)
    expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(['Υλικά', 'Άδεια', 'Χωρίς όνομα'])
    expect(wrapper.findAll('[role="tabpanel"]').map(panel => panel.text())).toEqual(['Βαμβάκι', EMPTY, 'Ανώνυμη'])
  })

  it.each(['tabs', 'accordion', 'stepper'])('opens the item of %s that holds what is picked, and marks each to be picked', async (type) => {
    const named = (label: string) => ({ label, title: label })
    const wrapper = await mountElement(type, [{ nodeId: 'i1', ...named('Πρώτο'), content: 'Ένα' }, { nodeId: 'i2', ...named('Δεύτερο'), elements: [{ type: 'card', part: { nodeId: 'c', title: 'Κάρτα', elements: [badge('βαθιά')] } }] }], {}, true)
    const isOpen = () => {
      const card = wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="βαθιά"]`).element
      return card.closest('[hidden]') === null && card.closest('[data-state="closed"]') === null
    }
    await vi.waitFor(() => expect(wrapper.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="βαθιά"]`).exists()).toBe(true))
    expect(isOpen()).toBe(false)

    await pick('βαθιά')
    await vi.waitFor(() => expect(isOpen()).toBe(true))
    // What is picked elsewhere leaves it as it is.
    await pick('αλλού')
    expect(isOpen()).toBe(true)
    await pick('i1')
    await vi.waitFor(() => expect(isOpen()).toBe(false))

    // Picked once more after something else opened another: it is open again.
    await pick('βαθιά')
    await vi.waitFor(() => expect(isOpen()).toBe(true))
    wrapper.getComponent({ name: type === 'tabs' ? 'UTabs' : type === 'stepper' ? 'UStepper' : 'UAccordion' }).vm.$emit('update:modelValue', 'i1')
    await vi.waitFor(() => expect(isOpen()).toBe(false))
    await pick('βαθιά')
    await vi.waitFor(() => expect(isOpen()).toBe(true))
  })
})
