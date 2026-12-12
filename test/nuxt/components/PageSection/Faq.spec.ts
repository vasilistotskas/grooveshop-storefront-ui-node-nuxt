import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Faq from '~/components/PageSection/Faq.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

const ITEMS = [
  { question: 'Πόσο κοστίζει η αποστολή;', answer: 'Δωρεάν από 50 €.' },
  { question: 'Μπορώ να επιστρέψω κάτι;', answer: 'Ναι, μέσα σε 30 ημέρες.' },
]

const mountFaq = (props: Record<string, unknown> = {}) =>
  mountSuspended(Faq, { route: false, props: { items: ITEMS, contactButton: {}, ...props } })

/**
 * The questions a store answers before it is asked, beside where to turn
 * when the answer is not there.
 */
describe('PageSection/Faq', () => {
  beforeEach(() => {
    setTenant()
    setTenantFeatures({ chatWidget: false })
  })

  it('opens on the first answer, the rest closed', async () => {
    const wrapper = await mountFaq()

    const triggers = wrapper.findAll('button')
    expect(triggers.map(button => [button.text(), button.attributes('aria-expanded')])).toEqual([
      [ITEMS[0]!.question, 'true'],
      [ITEMS[1]!.question, 'false'],
    ])
  })

  it('points to the contact page when the answer is not here', async () => {
    const wrapper = await mountFaq()

    expect(wrapper.find('h2').text()).toBe('Συχνές ερωτήσεις')
    const help = wrapper.find('h2 + p')
    expect(help.text()).toBe('Δεν το βρίσκεις; Επικοινώνησε μαζί μας.')
    expect(help.find('a').attributes('href')).toBe('/contact')
  })

  it('mentions the shopping assistant only where the store runs it', async () => {
    setTenantFeatures({ chatWidget: true })

    const wrapper = await mountFaq()

    expect(wrapper.find('h2 + p').text()).toBe('Δεν το βρίσκεις; Επικοινώνησε μαζί μας ή ρώτα τον βοηθό αγορών.')
  })

  it('says the operator\'s own line instead, when there is one', async () => {
    const wrapper = await mountFaq({ heading: 'Ερωτήσεις', subheading: 'Γράψε μας στο chat.' })

    expect(wrapper.find('h2').text()).toBe('Ερωτήσεις')
    expect(wrapper.find('h2 + p').text()).toBe('Γράψε μας στο chat.')
    expect(wrapper.find('h2 + p a').exists()).toBe(false)
  })

  it('draws the link\'s own text and address when the merchant sets them', async () => {
    const wrapper = await mountFaq({ contactButton: { label: 'Μίλα μαζί μας', to: '/about' } })

    const link = wrapper.find('h2 + p a')
    expect([link.text(), link.attributes('href')]).toEqual(['Μίλα μαζί μας', '/about'])
    expect(wrapper.find('h2 + p').text()).toBe('Δεν το βρίσκεις; Μίλα μαζί μας.')
  })

  it('draws the link as a button once the merchant chooses its look, in the sentence\'s place', async () => {
    const wrapper = await mountFaq({ contactButton: { variant: 'solid' } })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('label'), button.props('variant'), button.props('to')]).toEqual(['Επικοινώνησε μαζί μας', 'solid', '/contact'])
    expect(wrapper.find('h2 + p').text()).toBe('Δεν το βρίσκεις; Επικοινώνησε μαζί μας.')
  })

  it('draws no sentence while its part is hidden', async () => {
    setTenantFeatures({ chatWidget: true })

    const wrapper = await mountFaq({ contactButton: undefined })

    expect(wrapper.find('h2').text()).toBe('Συχνές ερωτήσεις')
    expect(wrapper.find('h2 + p').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Δεν το βρίσκεις')
    expect(wrapper.text()).not.toContain('βοηθό αγορών')
  })

  it('marks the link as the section\'s part on the editor\'s preview only', async () => {
    const props = { items: ITEMS, contactButton: { nodeId: 'faq-contactButton' } }
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(Faq, props)
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountSuspended(Faq, { route: false, props })

    expect(onCanvas.get('h2 + p a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('faq-contactButton')
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('renders nothing without questions', async () => {
    const wrapper = await mountFaq({ items: [] })

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
