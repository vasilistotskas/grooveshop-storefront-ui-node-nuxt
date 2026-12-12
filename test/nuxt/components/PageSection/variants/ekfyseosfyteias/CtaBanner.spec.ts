import { describe, it, expect, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import CtaBanner from '~/components/PageSection/variants/ekfyseosfyteias/CtaBanner.vue'

/**
 * One ask: the question, an optional line, and its `primaryButton` part.
 * The operator's `backgroundColor` is not a way to leave the store's
 * colour roles.
 */
const PROPS = {
  heading: 'Θέλετε να συνεργαστούμε σε μια δράση ή εκδήλωση;',
  description: 'Γράψτε μας.',
  primaryButton: { label: 'Επικοινωνήστε μαζί μας', to: '/contact' },
}

describe('ekfyseosfyteias cta_banner', () => {
  it('asks in an h2 and offers the button as the tenant\'s apricot pill', async () => {
    const wrapper = await mountSuspended(CtaBanner, { route: false, props: PROPS })

    expect(wrapper.find('h2').text()).toBe(PROPS.heading)
    expect(wrapper.text()).toContain(PROPS.description)
    const link = wrapper.find('a')
    expect([link.text(), link.attributes('href')]).toEqual([PROPS.primaryButton.label, '/contact'])
    expect(wrapper.findComponent({ name: 'PageSectionVariantsEkfyseosfyteiasLink' }).props('look')).toBe('apricot')
  })

  it('draws the merchant\'s button once they choose its look', async () => {
    const wrapper = await mountSuspended(CtaBanner, {
      route: false,
      props: { ...PROPS, primaryButton: { ...PROPS.primaryButton, color: 'primary', variant: 'outline' } },
    })

    expect(wrapper.findComponent({ name: 'PageSectionVariantsEkfyseosfyteiasLink' }).exists()).toBe(false)
    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('label')]).toEqual(['primary', 'outline', PROPS.primaryButton.label])
  })

  it('opens with its own space above the box, and drops it right after a paper band', async () => {
    const wrapper = await mountSuspended(CtaBanner, { route: false, props: PROPS })

    // The class pair is the contract: a sibling selector on the band's
    // own surface, which happy-dom cannot lay out. On the cellar the box
    // sat flush against the raised gift band above it.
    const band = wrapper.find('section')
    expect(band.classes()).toEqual(expect.arrayContaining([
      'pt-[clamp(64px,8vw,112px)]',
      '[[data-fy-surface=ground]+&]:pt-0',
    ]))
    expect(band.attributes('data-fy-surface')).toBe('ground')
  })

  it('ignores backgroundColor', async () => {
    const wrapper = await mountSuspended(CtaBanner, {
      route: false,
      props: { ...PROPS, backgroundColor: '#ff0000' },
    })

    expect(wrapper.html()).not.toMatch(/ff0000|rgb\(255, ?0, ?0\)/i)
  })

  it.each([
    { name: 'without its link', primaryButton: { label: PROPS.primaryButton.label } },
    { name: 'while it is hidden', primaryButton: undefined },
  ])('draws no button $name', async ({ primaryButton }) => {
    const wrapper = await mountSuspended(CtaBanner, {
      route: false,
      props: { ...PROPS, primaryButton },
    })

    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('renders nothing when empty', async () => {
    const wrapper = await mountSuspended(CtaBanner, { route: false, props: {} })

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('is no box while its slot holds only an element that draws nothing yet', async () => {
    const wrapper = await mountSuspended(CtaBanner, { route: false, props: { extras: { nodeId: 'ask-extras', elements: [{ type: 'alert', part: { nodeId: 'e1' } }] } } })

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('draws the elements of its open slot in the box, under the question', async () => {
    const extras: ElementGroupProps = { nodeId: 'ask-extras', elements: [{ type: 'badge', part: { nodeId: 'e1', label: 'Νέο' } }] }
    const wrapper = await mountSuspended(CtaBanner, { route: false, props: { ...PROPS, extras } })

    await vi.waitFor(() => expect(wrapper.find('[data-slot="base"]').exists()).toBe(true))
    expect(wrapper.get('[data-slot="base"]').text()).toBe('Νέο')
    expect(wrapper.get('h2').element.parentElement!.contains(wrapper.get('[data-slot="base"]').element)).toBe(true)
  })
})
