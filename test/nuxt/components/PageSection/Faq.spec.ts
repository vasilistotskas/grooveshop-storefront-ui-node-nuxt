import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import Faq from '~/components/PageSection/Faq.vue'
import faqSource from '~/components/PageSection/Faq.vue?raw'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/** The component's own texts, as it formats them. */
const texts = componentTexts(faqSource, 'Faq.vue')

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

    expect(wrapper.find('h2').text()).toBe(texts.t('heading'))
    const help = wrapper.find('h2 + p')
    expect(help.text()).toBe(texts.t('help', { contact: texts.t('contact') }))
    expect(help.find('a').attributes('href')).toBe('/contact')
  })

  it('mentions the shopping assistant only where the store runs it', async () => {
    setTenantFeatures({ chatWidget: true })

    const wrapper = await mountFaq()

    expect(wrapper.find('h2 + p').text()).toBe(texts.t('help_chat', { contact: texts.t('contact') }))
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
    expect(wrapper.find('h2 + p').text()).toBe(texts.t('help', { contact: 'Μίλα μαζί μας' }))
  })

  it('draws the link as a button once the merchant chooses its look, in the sentence\'s place', async () => {
    const wrapper = await mountFaq({ contactButton: { variant: 'solid' } })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('label'), button.props('variant'), button.props('to')]).toEqual([texts.t('contact'), 'solid', '/contact'])
    expect(wrapper.find('h2 + p').text()).toBe(texts.t('help', { contact: texts.t('contact') }))
  })

  it('keeps the bare link while the merchant sets nothing on the contact part', async () => {
    const wrapper = await mountFaq({ contactButton: {} })

    expect(wrapper.findComponent({ name: 'UButton' }).exists()).toBe(false)
    const link = wrapper.find('h2 + p a')
    expect([link.text(), link.attributes('href')]).toEqual([texts.t('contact'), '/contact'])
  })

  it('opens the bare link as the merchant set it, with its own look', async () => {
    const wrapper = await mountFaq({ contactButton: { target: true, rel: true } })

    expect(wrapper.findComponent({ name: 'UButton' }).exists()).toBe(false)
    const link = wrapper.find('h2 + p a')
    expect([link.text(), link.attributes('target'), link.attributes('rel')]).toEqual([texts.t('contact'), '_blank', 'sponsored noopener noreferrer'])
  })

  it.each([
    ['a switch that is off', { block: false, target: false }],
    ['a picture that is gone', { avatar: { src: { status: 'missing' } } }],
  ])('keeps the bare link for %s', async (_, contactButton) => {
    const wrapper = await mountFaq({ contactButton })

    expect(wrapper.findComponent({ name: 'UButton' }).exists()).toBe(false)
    expect(wrapper.find('h2 + p a').attributes('target')).toBeUndefined()
  })

  it('draws the button when only an avatar is set on the contact part', async () => {
    const wrapper = await mountFaq({ contactButton: { avatar: { text: 'GS' } } })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect(button.exists()).toBe(true)
    expect([button.props('label'), button.props('to')]).toEqual([texts.t('contact'), '/contact'])
    expect(button.props('avatar')).toMatchObject({ text: 'GS' })
    expect(button.text()).toContain('GS')
  })

  it('draws the button when only an end icon is set on the contact part', async () => {
    const wrapper = await mountFaq({ contactButton: { trailingIcon: 'i-lucide-arrow-right' } })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect(button.exists()).toBe(true)
    expect([button.props('label'), button.props('trailingIcon'), button.props('to')]).toEqual([texts.t('contact'), 'i-lucide-arrow-right', '/contact'])
  })

  it('draws no sentence while its part is hidden', async () => {
    setTenantFeatures({ chatWidget: true })

    const wrapper = await mountFaq({ contactButton: undefined })

    expect(wrapper.find('h2').text()).toBe(texts.t('heading'))
    expect(wrapper.find('h2 + p').exists()).toBe(false)
    for (const fragment of texts.t('help_chat', { contact: '\u0000' }).split('\u0000').map(part => part.trim()).filter(Boolean)) {
      expect(wrapper.text()).not.toContain(fragment)
    }
  })

  it('marks the link as the section\'s part on the editor\'s preview only', async () => {
    const props = { items: ITEMS, contactButton: { nodeId: 'faq-contactButton' } }
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderMark()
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
