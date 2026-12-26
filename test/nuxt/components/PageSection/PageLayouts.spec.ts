import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import FreeSection from '~/components/PageSection/FreeSection.vue'
import { BUILDER_CANVAS_NODE_ATTRIBUTE } from '~~/shared/constants/builderEditor'
import { setTenant } from '~~/test/helpers/tenant'

const surface = vi.hoisted(() => ({ current: null as 'canvas' | null }))
mockNuxtImport('useBuilderSurface', () => () => surface.current)

/** The elements made of Nuxt UI's page components: words beside elements, an icon with words, the packages of a service. */
const badge = (nodeId: string): ElementItem => ({ type: 'badge', part: { nodeId, label: nodeId } })
const button = (nodeId: string, to?: string): ElementItem => ({ type: 'button', part: { nodeId, label: nodeId, to } })
const feature = (nodeId: string, part: Partial<UiPart> = {}): ElementItem => ({ type: 'page_feature', part: { nodeId, title: nodeId, ...part } })

async function mountElements(elements: ElementItem[], { heading, canvas = false }: { heading?: string, canvas?: boolean } = {}) {
  surface.current = canvas ? 'canvas' : null
  return mountSuspended(defineComponent({
    setup() {
      provideClosedElements()
      if (canvas) provideBuilderMark()
      return () => h(UApp, null, { default: () => h(FreeSection, { heading, elements }) })
    },
  }), { route: false })
}
type Mounted = Awaited<ReturnType<typeof mountElements>>
const headings = (wrapper: Mounted) => wrapper.findAll('h1, h2, h3, h4, h5, h6').map(({ element }) => `${element.tagName} ${element.textContent.trim()}`)
const marks = (wrapper: Mounted) => new Set(wrapper.findAll(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).map(node => node.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)))
const drawn = (wrapper: Mounted, words: string) => vi.waitFor(() => expect(wrapper.text()).toContain(words))

beforeEach(() => {
  setTenant({ schemaName: 'test', assetsDomain: '' })
})

const SIDES = (): ElementItem => ({ type: 'page_section', part: {
  nodeId: 's', headline: 'Πώς δουλεύει', title: 'Επισκευές', description: 'Σε δύο μέρες.',
  body: { nodeId: 's-body', elements: [feature('Εγγύηση'), button('Κλείσε ραντεβού', '/contact')] },
  elements: [feature('Δίπλα'), badge('Νέο')],
} })
const PLANS = (settings: Partial<UiPart> = {}): ElementItem => ({ type: 'pricing_plans', part: { nodeId: 'p', ...settings, plans: [
  { nodeId: 'p1', title: 'Βασικό', price: 'Από 30 €', billingPeriod: 'ανά άτομο', billingCycle: 'τον μήνα', features: 'Έλεγχος\n\n  Καθαρισμός  \n<b>1+1</b>', terms: 'Χωρίς δέσμευση', elements: [button('Κλείσε', '/contact')] },
  { nodeId: 'p2', title: 'Πλήρες', price: '80 €', badge: 'Το πιο δημοφιλές', highlight: true },
  { nodeId: 'p3', title: 'Μόνο όνομα' },
] } })

describe('words with elements beside them', () => {
  it('put the words first, the elements beside them, and each title one level under the one it stands below', async () => {
    const wrapper = await mountElements([SIDES()], { heading: 'Υπηρεσίες' })
    await drawn(wrapper, 'Νέο')

    expect(headings(wrapper)).toEqual(['H2 Υπηρεσίες', 'H3 Επισκευές', 'H4 Εγγύηση', 'H4 Δίπλα'])
    expect(wrapper.get('[data-slot="headline"]').text()).toBe('Πώς δουλεύει')
    expect(wrapper.get('[data-slot="body"] a').attributes('href')).toBe('/contact')
    const [words, beside] = wrapper.get('[data-slot="container"]').element.children
    expect([words!.textContent.includes('Σε δύο μέρες.'), beside!.textContent.includes('Νέο')]).toEqual([true, true])
  })

  it('without a title leave what they hold at their own level, and with nothing at all are not drawn', async () => {
    const { part } = SIDES()
    const wrapper = await mountElements([{ type: 'page_section', part: { ...part, title: undefined } }], { heading: 'Υπηρεσίες' })
    await drawn(wrapper, 'Νέο')
    expect(headings(wrapper)).toEqual(['H2 Υπηρεσίες', 'H3 Εγγύηση', 'H3 Δίπλα'])
    expect((await mountElements([{ type: 'page_section', part: { nodeId: 's', elements: [{ type: 'image', part: { nodeId: 'i' } }] } }])).find('section').exists()).toBe(false)
  })

  it('show both sides on the editor\'s preview before anything is filled in, each to be picked', async () => {
    const wrapper = await mountElements([{ type: 'page_section', part: { nodeId: 's', body: { nodeId: 's-body' }, elements: [{ type: 'image', part: { nodeId: 'i' } }] } }], { canvas: true })
    await drawn(wrapper, 'Χωρίς όνομα')
    expect(marks(wrapper)).toEqual(new Set(['s', 'i']))
  })
})

describe('an icon with words', () => {
  it('is a heading of its place, and one link named by it where it leads somewhere', async () => {
    const wrapper = await mountElements([feature('Δωρεάν αποστολή', { icon: 'i-lucide-truck', description: 'Από 40 €', to: '/products' }), { type: 'page_feature', part: { nodeId: 'x', description: 'Χωρίς τίτλο', to: '/products' } }])
    await drawn(wrapper, 'Από 40 €')
    expect(headings(wrapper)).toEqual(['H2 Δωρεάν αποστολή'])
    expect(wrapper.findAll('a').map(link => [link.attributes('href'), link.attributes('aria-label')])).toEqual([['/products', 'Δωρεάν αποστολή']])
    expect(wrapper.text()).not.toContain('Χωρίς τίτλο')
  })
})

describe('the packages of a service', () => {
  it('draw what was written, a point for each line, and leave out one that says nothing but its name', async () => {
    const wrapper = await mountElements([PLANS()], { heading: 'Επισκευές' })
    await drawn(wrapper, 'Πλήρες')

    expect(headings(wrapper)).toEqual(['H2 Επισκευές', 'H3 Βασικό', 'H3 Πλήρες'])
    expect(wrapper.findAll('[data-slot="price"]').map(price => price.text())).toEqual(['Από 30 €', '80 €'])
    expect(wrapper.findAll('li').map(point => point.text())).toEqual(['Έλεγχος', 'Καθαρισμός', '<b>1+1</b>'])
    expect([wrapper.get('[data-slot="billingPeriod"]').text(), wrapper.get('[data-slot="billingCycle"]').text(), wrapper.get('[data-slot="terms"]').text(), wrapper.get('[data-slot="badge"]').text()]).toEqual(['ανά άτομο', 'τον μήνα', 'Χωρίς δέσμευση', 'Το πιο δημοφιλές'])
    await vi.waitFor(() => expect(wrapper.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([['Κλείσε', '/contact']]))
  })

  it('say on the editor\'s preview which plan lacks its name or everything under it', async () => {
    const plans = PLANS()
    ;(plans.part.plans as UiPart[]).push({ nodeId: 'p4', price: '5 €' })
    const wrapper = await mountElements([plans], { canvas: true })
    const note = useNuxtApp().$i18n.t('builder_canvas.empty_element')
    const noted = () => ['p1', 'p2', 'p3', 'p4'].filter(id => wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="${id}"]`).text().includes(note))

    await vi.waitFor(() => expect(noted()).toEqual(['p3', 'p4']))
  })

  it('strike no price through, whatever a stored plan holds, and tell a search engine no price', async () => {
    const plans = PLANS()
    ;(plans.part.plans as UiPart[])[1]!.discount = '50 €'
    const wrapper = await mountElements([plans])
    await drawn(wrapper, '80 €')
    expect([wrapper.find('[data-slot="discount"]').exists(), wrapper.text().includes('50 €'), wrapper.html().includes('itemprop')]).toEqual([false, false, false])
  })

  it('stand on the editor\'s preview empty, each to be picked, as many as there are', async () => {
    const wrapper = await mountElements([{ type: 'pricing_plans', part: { nodeId: 'p', plans: ['p1', 'p2', 'p3'].map(nodeId => ({ nodeId })) } }], { canvas: true })
    await vi.waitFor(() => expect(marks(wrapper)).toEqual(new Set(['p', 'p1', 'p2', 'p3'])))
    expect(headings(wrapper)).toEqual(['H2 Χωρίς όνομα', 'H2 Χωρίς όνομα', 'H2 Χωρίς όνομα'])
  })
})
