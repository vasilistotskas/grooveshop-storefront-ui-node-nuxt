import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import SectionHeader from '~/components/PageSection/variants/ekfyseosfyteias/SectionHeader.vue'

/** "See all" as a section hands it over (`useButtonElement`). */
const seeAll = (chosen: Partial<ButtonElement> = {}): ButtonElement => ({
  slot: 'seeAllButton',
  label: 'Όλες οι δράσεις',
  to: '/blog',
  color: 'neutral',
  variant: 'link',
  size: 'md',
  ownLook: true,
  ownSize: true,
  mark: {},
  ...chosen,
})

/**
 * The header shared by the bands: eyebrow and h2 on one side, the lead
 * and the link on the other. Each part is optional.
 */
describe('ekfyseosfyteias SectionHeader', () => {
  it('prints the eyebrow, the h2, the lead and the link', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      route: false,
      props: {
        eyebrow: 'Δράσεις',
        heading: 'Ένας χρόνος στη Φυτειά.',
        lead: 'Δράσεις που οργανώνουμε.',
        button: seeAll(),
      },
    })

    expect(wrapper.find('h2').text()).toBe('Ένας χρόνος στη Φυτειά.')
    expect(wrapper.text()).toContain('Δράσεις που οργανώνουμε.')
    expect(wrapper.text()).toContain('Δράσεις')
    const link = wrapper.find('a')
    expect([link.text(), link.attributes('href')]).toEqual(['Όλες οι δράσεις', '/blog'])
  })

  it('is just the heading when it has neither lead nor link', async () => {
    const wrapper = await mountSuspended(SectionHeader, { route: false, props: { heading: 'Μόνο τίτλος' } })

    expect(wrapper.find('h2').text()).toBe('Μόνο τίτλος')
    expect(wrapper.find('p').exists()).toBe(false)
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('draws the tenant\'s text link while the merchant chooses none of its look', async () => {
    const wrapper = await mountSuspended(SectionHeader, { route: false, props: { heading: 'Τίτλος', button: seeAll() } })

    expect(wrapper.findComponent({ name: 'UButton' }).exists()).toBe(false)
    expect(wrapper.get('a').classes()).toContain('underline')
  })

  it('draws the merchant\'s button once they choose its look, marked on the editor\'s preview', async () => {
    const wrapper = await mountSuspended(SectionHeader, {
      route: false,
      props: { heading: 'Τίτλος', button: seeAll({ color: 'primary', variant: 'solid', ownLook: false, mark: { [BUILDER_CANVAS_NODE_ATTRIBUTE]: 's-seeAllButton' } }) },
    })

    const button = wrapper.getComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('label')]).toEqual(['primary', 'solid', 'Όλες οι δράσεις'])
    expect(wrapper.get('a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('s-seeAllButton')
  })

  it('renders nothing when empty', async () => {
    const wrapper = await mountSuspended(SectionHeader, { route: false, props: {} })

    expect(wrapper.find('h2').exists()).toBe(false)
    expect(wrapper.find('div').exists()).toBe(false)
  })
})
