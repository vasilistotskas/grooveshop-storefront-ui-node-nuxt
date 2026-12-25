import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import FeaturesGrid from '~/components/PageSection/FeaturesGrid.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { makePromotion } from '~~/test/fixtures/promotion'
import { setTenant } from '~~/test/helpers/tenant'

const { surface } = vi.hoisted(() => ({ surface: { value: null as string | null } }))
mockNuxtImport('useBuilderSurface', () => () => surface.value)

const picture = makeResolvedImage('media/demo/uploads/card.jpg', 'Ένα εργαστήριο')
const button: ElementItem = { type: 'button', part: { label: 'Κλείσε θέση', to: '/contact' } }
const badge: ElementItem = { type: 'badge', part: { label: 'Νέο' } }

const mountGrid = (item: Partial<FeatureItemProps>, props: Record<string, unknown> = {}) =>
  mountSuspended(FeaturesGrid, { route: false, props: { heading: 'Υπηρεσίες', items: [{ title: 'Σεμινάρια', ...item }], ...props } })

beforeEach(() => {
  setTenant()
})

/** What a merchant adds to a card, in both looks: each draws a component of its own. */
describe.each([['usual', undefined], ['magazine', 'magazine']] as const)('a card of features_grid in its %s look', (_name, look) => {
  it('is titled with a real heading under the section\'s own', async () => {
    const wrapper = await mountGrid({}, { look, prompt: { title: 'Κάτι άλλο;' } })

    expect(wrapper.findAll('h2, h3').map(({ element }) => [element.tagName, element.textContent!.trim()]))
      .toEqual([['H2', 'Υπηρεσίες'], ['H3', 'Σεμινάρια'], ['H3', 'Κάτι άλλο;']])
  })

  it('is no link and holds nothing more than it was given', async () => {
    const wrapper = await mountGrid({ text: 'Κάθε μήνα.' }, { look })

    expect(wrapper.findAll('a, button, img')).toHaveLength(0)
  })

  it('is one link, named by its title, beside its button and never around it', async () => {
    const wrapper = await mountGrid({ to: '/services', elements: [badge, button] }, { look })

    const links = wrapper.findAll('a')
    expect(links.map(link => [link.text(), link.attributes('href')])).toEqual([['Σεμινάρια', '/services'], ['Κλείσε θέση', '/contact']])
    expect(wrapper.findAll('a a, a button, button a')).toHaveLength(0)
    expect(wrapper.text()).toContain('Νέο')
  })

  it('holds a button that acts on the page, beside its link too', async () => {
    const copy: ElementItem = { type: 'button', part: { label: 'Πάρε τον κωδικό', action: { kind: 'copyCode', promotion: { status: 'ok', value: makePromotion({ code: 'SUMMER10' }) } } } }
    const wrapper = await mountGrid({ to: '/services', elements: [copy] }, { look })

    await vi.waitFor(() => expect(wrapper.findAll('button').map(button => button.text())).toEqual(['Πάρε τον κωδικόSUMMER10']))
    expect(wrapper.findAll('a').map(link => link.text())).toEqual(['Σεμινάρια'])
    expect(wrapper.find('a button').exists()).toBe(false)
  })

  it('sends a link to someone else\'s page as it was written', async () => {
    const wrapper = await mountGrid({ to: 'https://example.com/offer' }, { look })

    expect(wrapper.get('h3 a').attributes('href')).toBe('https://example.com/offer')
  })

  it('shows its picture with its description, or with none where the merchant called it decoration', async () => {
    const described = await mountGrid({ image: picture }, { look })
    const decorative = await mountGrid({ image: picture, imageDecorative: true }, { look })

    expect([described.get('img').attributes('alt'), decorative.get('img').attributes('alt')]).toEqual(['Ένα εργαστήριο', ''])
  })

  it('draws no picture for one that is gone, and no row for elements with nothing to show', async () => {
    const wrapper = await mountGrid({ image: { status: 'missing' }, elements: [{ type: 'badge', part: {} }] }, { look })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.findAllComponents({ name: 'PageSectionElement' })).toHaveLength(0)
    expect(wrapper.find('[data-slot=footer]').exists()).toBe(false)
  })

  it('keeps the icon under the picture', async () => {
    const wrapper = await mountGrid({ image: picture, icon: 'i-lucide-truck' }, { look })

    expect(wrapper.findAllComponents({ name: 'UIcon' }).map(icon => icon.props('name'))).toEqual(['i-lucide-truck'])
  })

  it('crops the pictures of a row of cards alike, and shows one whole in columns of uneven height', async () => {
    const rows = await mountGrid({ image: picture }, { look })
    const uneven = await mountGrid({ image: picture }, { look, layout: 'uneven' })

    expect(rows.get('img').classes()).toContain('object-cover')
    expect(uneven.get('img').classes()).not.toContain('object-cover')
  })

  it('packs the cards in as many columns as were asked for, in their order', async () => {
    const items = ['Α', 'Β', 'Γ'].map(title => ({ title }))
    const wrapper = await mountGrid({}, { look, layout: 'uneven', columns: 2, items })

    const columns = wrapper.getComponent({ name: 'UPageColumns' })
    expect(columns.classes()).toEqual(expect.arrayContaining(['columns-1', 'sm:columns-2', 'md:columns-2', 'lg:columns-2']))
    expect(columns.findAll('h3').map(title => title.text())).toEqual(['Α', 'Β', 'Γ'])
  })

  it('says a small line above the heading', async () => {
    const wrapper = await mountGrid({}, { look, eyebrow: 'Τι κάνουμε' })

    expect(wrapper.text()).toMatch(/^Τι κάνουμε\s*Υπηρεσίες/)
  })

  it('lets every element be picked on the editor\'s preview, and only what can be pressed on the store', async () => {
    const row = async () => (await mountGrid({ to: '/services', elements: [badge, button] }, { look })).getComponent({ name: 'PageSectionElementGroup' }).classes()
    const store = await row()
    surface.value = 'canvas'
    const canvas = await row()
    surface.value = null

    expect([store.includes('*:relative'), canvas.includes('*:relative')]).toEqual([false, true])
  })
})

it('dresses a card\'s button in the accent, and in neutral on the tinted cards of the magazine look, where the accent does not read', async () => {
  const dress = async (look?: 'magazine') => (await mountGrid({ elements: [button] }, { look })).getComponent({ name: 'UButton' }).props()
  const [usual, magazine] = [await dress(), await dress('magazine')]

  expect([[usual.color, usual.variant], [magazine.color, magazine.variant]]).toEqual([['secondary', 'outline'], ['neutral', 'outline']])
})

it('numbers the cards of uneven columns as a list, in the magazine look', async () => {
  const wrapper = await mountGrid({}, { look: 'magazine', layout: 'uneven', marker: 'number' })

  expect(wrapper.getComponent({ name: 'UPageColumns' }).element.tagName).toBe('OL')
})

it('keeps the cards apart, and divides one frame with a line', async () => {
  const gaps = async (decor?: string) => (await mountGrid({}, { decor })).getComponent({ name: 'UPageCard' }).element.parentElement!.className.match(/\bgap-\S+/g)

  expect([await gaps(), await gaps('gradient_tiles'), await gaps('framed')]).toEqual([['gap-5'], ['gap-5'], ['gap-px']])
})

it('draws cards of uneven height apart, not as cells of one frame', async () => {
  const wrapper = await mountGrid({}, { layout: 'uneven', decor: 'framed' })

  expect(wrapper.getComponent({ name: 'UPageCard' }).classes()).toContain('rounded-xl')
})
