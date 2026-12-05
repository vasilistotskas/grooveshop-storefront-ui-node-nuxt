import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import FeaturesGrid from '~/components/PageSection/FeaturesGrid.vue'

const ITEMS = [
  { title: 'Δωρεάν αποστολή', text: 'Για παραγγελίες άνω των 40 €.', icon: 'i-lucide-truck' },
  { title: 'Επιστροφές', text: 'Σε 30 ημέρες.' },
  { title: 'Ασφαλείς πληρωμές' },
]

const mountGrid = (props: Record<string, unknown> = {}) =>
  mountSuspended(FeaturesGrid, { route: false, props: { items: ITEMS, ...props } })

/** The grid as the editor's preview draws it: inside section `s`. */
const OnCanvas = defineComponent({
  props: { seeAllButton: { type: Object, required: true }, promptButton: { type: Object, required: true } },
  setup(props) {
    provideBuilderPartMark()
    return () => h(FeaturesGrid, { items: ITEMS, heading: 'Γιατί εμάς', prompt: { title: 'Κάτι άλλο;' }, ...props })
  },
})

/**
 * What the store promises, in cells, with a closing card for the shopper
 * who did not find theirs. Its link to the full list (`seeAllButton`) and
 * the card's button (`promptButton`) are its parts.
 */
describe('PageSection/FeaturesGrid', () => {
  it('draws a cell for each item, under the heading and its standfirst', async () => {
    const wrapper = await mountGrid({ heading: 'Γιατί εμάς', body: 'Τρεις λόγοι.' })

    expect(wrapper.find('h2').text()).toBe('Γιατί εμάς')
    expect(wrapper.text()).toContain('Τρεις λόγοι.')
    for (const item of ITEMS) expect(wrapper.text()).toContain(item.title)
  })

  it('takes the operator\'s title where no heading is set', async () => {
    const wrapper = await mountGrid({ title: 'Οι εγγυήσεις μας' })

    expect(wrapper.find('h2').text()).toBe('Οι εγγυήσεις μας')
  })

  it('links the heading row to the full list through its see all part, in the band\'s own button', async () => {
    const wrapper = await mountGrid({ heading: 'Γιατί εμάς', seeAllButton: { label: 'Όλες οι υπηρεσίες', to: '/services' } })

    const link = wrapper.find('a')
    expect([link.text(), link.attributes('href')]).toEqual(['Όλες οι υπηρεσίες', '/services'])
    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('size')]).toEqual(['neutral', 'outline', 'sm'])
  })

  it.each([
    { name: 'an empty part', seeAllButton: {} },
    { name: 'a hidden part', seeAllButton: undefined },
  ])('draws no link in the heading row for $name', async ({ seeAllButton }) => {
    const wrapper = await mountGrid({ heading: 'Γιατί εμάς', seeAllButton })

    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('ends the grid with the card, linked where its button goes, its button a text link with an arrow', async () => {
    const wrapper = await mountGrid({
      prompt: { title: 'Δεν το βρήκες;', text: 'Γράψε μας τι ψάχνεις.' },
      promptButton: { label: 'Επικοινωνία', to: '/contact' },
    })

    expect(wrapper.text()).toContain('Δεν το βρήκες;')
    expect(wrapper.text()).toContain('Γράψε μας τι ψάχνεις.')
    expect(wrapper.find('a[href="/contact"]').exists()).toBe(true)
    const button = wrapper.findAllComponents({ name: 'UButton' }).find(found => found.props('label') === 'Επικοινωνία')!
    expect([button.props('to'), button.props('variant'), button.props('trailingIcon')]).toEqual(['/contact', 'link', 'i-heroicons-arrow-right'])
  })

  it('links the card where its button goes while the button has no label to draw', async () => {
    const wrapper = await mountGrid({ prompt: { title: 'Δεν το βρήκες;' }, promptButton: { to: '/contact' } })

    expect(wrapper.find('a[href="/contact"]').exists()).toBe(true)
    expect(wrapper.findAllComponents({ name: 'UButton' })).toHaveLength(0)
  })

  it('draws the merchant\'s colour and style for the card\'s button, without the arrow', async () => {
    const wrapper = await mountGrid({
      prompt: { title: 'Δεν το βρήκες;' },
      promptButton: { label: 'Επικοινωνία', to: '/contact', color: 'primary', variant: 'solid' },
    })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('trailingIcon')]).toEqual(['primary', 'solid', undefined])
  })

  it('draws the card neither linked nor with a button while its part is hidden', async () => {
    const wrapper = await mountGrid({ prompt: { title: 'Δεν το βρήκες;' } })

    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('marks both buttons as the section\'s parts on the editor\'s preview', async () => {
    const wrapper = await mountSuspended(OnCanvas, {
      route: false,
      props: {
        seeAllButton: { nodeId: 's-seeAllButton', label: 'Όλες', to: '/services' },
        promptButton: { nodeId: 's-promptButton', label: 'Επικοινωνία', to: '/contact' },
      },
    })

    const marks = wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(marked => marked.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))
    expect(marks).toEqual(['s-seeAllButton', 's-promptButton'])
  })

  it('renders nothing without items', async () => {
    const wrapper = await mountGrid({ items: [], heading: 'Κενό', seeAllButton: { label: 'Όλες', to: '/services' } })

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
