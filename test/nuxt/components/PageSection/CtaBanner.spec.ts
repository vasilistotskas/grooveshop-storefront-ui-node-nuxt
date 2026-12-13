import { describe, it, expect, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import CtaBanner from '~/components/PageSection/CtaBanner.vue'

const mountBanner = (props: Record<string, unknown>) => mountSuspended(CtaBanner, { route: false, props })

/** The banner as the editor's preview draws it: inside section `s`. */
const OnCanvas = defineComponent({
  props: { primaryButton: { type: Object, required: true } },
  setup(props) {
    provideBuilderPartMark()
    return () => h(CtaBanner, { heading: 'Τίτλος', primaryButton: props.primaryButton })
  },
})

/**
 * One ask, alone on a band. The operator's own colour overrides the
 * surface, and because a hex says nothing about the text on it, the
 * copy takes whichever colour clears AA on it. It is set on the band
 * and inherited, never a mode-dependent class: the page's own text
 * colours flip in dark mode and the operator's hex does not. Its button
 * is its `primaryButton` part.
 */
describe('PageSection/CtaBanner', () => {
  it('switches the copy to light over a dark operator colour', async () => {
    const wrapper = await mountBanner({ heading: 'Δωρεάν αποστολή', backgroundColor: '#1F2937' })

    expect(wrapper.find('section').attributes('style')).toContain('background-color: #1F2937')
    expect(wrapper.find('section').attributes('style')).toContain('color: #ffffff')
    expect(wrapper.find('h2').classes()).not.toContain('text-highlighted')
  })

  it('switches the copy to dark over a light one, in both colour modes', async () => {
    const wrapper = await mountBanner({ heading: 'Δωρεάν αποστολή', backgroundColor: '#FFF7ED' })

    // Explicit near-black, so dark mode cannot put its white headings on it.
    expect(wrapper.find('section').attributes('style')).toContain('color: #171717')
    expect(wrapper.find('h2').classes()).not.toContain('text-highlighted')
  })

  it('keeps AA over a mid-tone, where neither white nor the ink does', async () => {
    // Terracotta: white 4.17:1, #171717 4.30:1, black 5.04:1.
    const wrapper = await mountBanner({ heading: 'Δωρεάν αποστολή', backgroundColor: '#b3694b' })

    expect(wrapper.find('section').attributes('style')).toContain('color: #000000')
  })

  it('links its part\'s button to the operator\'s target, in the accent\'s large solid button', async () => {
    const wrapper = await mountBanner({ heading: 'Τίτλος', primaryButton: { label: 'Αγόρασε', to: '/products' } })

    const link = wrapper.find('a')
    expect([link.text(), link.attributes('href')]).toEqual(['Αγόρασε', '/products'])
    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('size')]).toEqual(['secondary', 'solid', 'xl'])
  })

  it('draws the button white on a dark operator colour while the merchant leaves its look alone', async () => {
    const wrapper = await mountBanner({ heading: 'Τίτλος', backgroundColor: '#1F2937', primaryButton: { label: 'Αγόρασε', to: '/products' } })

    expect(wrapper.find('a').classes()).toContain('bg-white')
  })

  it('draws the merchant\'s colour, style, size and icon instead, without the white', async () => {
    const wrapper = await mountBanner({
      heading: 'Τίτλος',
      backgroundColor: '#1F2937',
      primaryButton: { label: 'Αγόρασε', to: '/products', color: 'primary', variant: 'outline', size: 'md', icon: 'i-lucide-tag' },
    })

    const button = wrapper.findComponent({ name: 'UButton' })
    expect([button.props('color'), button.props('variant'), button.props('size'), button.props('icon')]).toEqual(['primary', 'outline', 'md', 'i-lucide-tag'])
    expect(wrapper.find('a').classes()).not.toContain('bg-white')
  })

  it('marks the button as the section\'s part on the editor\'s preview', async () => {
    const wrapper = await mountSuspended(OnCanvas, { route: false, props: { primaryButton: { nodeId: 's-primaryButton', label: 'Αγόρασε', to: '/products' } } })

    expect(wrapper.find('a').attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('s-primaryButton')
  })

  it.each([
    { name: 'a label without a link', primaryButton: { label: 'Αγόρασε' } },
    { name: 'a link without a label', primaryButton: { to: '/products' } },
    { name: 'a hidden part', primaryButton: undefined },
  ])('draws no button for $name', async ({ primaryButton }) => {
    const wrapper = await mountBanner({ heading: 'Τίτλος', primaryButton })

    expect(wrapper.find('h2').text()).toBe('Τίτλος')
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('renders nothing without a heading, a description or a button', async () => {
    const wrapper = await mountBanner({ primaryButton: { label: 'Αγόρασε' } })

    expect(wrapper.find('section').exists()).toBe(false)
  })

  it('draws the elements of its open slot under the copy, and is a band for them alone', async () => {
    const extras: ElementGroupProps = { nodeId: 'ask-extras', elements: [{ type: 'badge', part: { nodeId: 'e1', label: 'Νέο' } }] }

    const withCopy = await mountBanner({ heading: 'Δωρεάν αποστολή', extras })
    await vi.waitFor(() => expect(withCopy.find('[data-slot="base"]').exists()).toBe(true))
    expect(withCopy.get('[data-slot="base"]').text()).toBe('Νέο')
    expect(withCopy.get('h2').element.parentElement!.contains(withCopy.get('[data-slot="base"]').element)).toBe(true)

    const alone = await mountBanner({ extras })
    await vi.waitFor(() => expect(alone.find('[data-slot="base"]').exists()).toBe(true))
    expect(alone.find('section').exists()).toBe(true)
  })

  it('holds the elements of its slot in the scheme of an operator colour band, as the copy is', async () => {
    const extras: ElementGroupProps = { nodeId: 'ask-extras', elements: [{ type: 'badge', part: { nodeId: 'e1', label: 'Νέο' } }] }
    const slot = async (props: Record<string, unknown>) => {
      const wrapper = await mountBanner({ heading: 'Δωρεάν αποστολή', extras, ...props })
      await vi.waitFor(() => expect(wrapper.find('[data-slot="base"]').exists()).toBe(true))
      return wrapper.get('[data-slot="base"]').element.parentElement!.classList
    }

    // Nuxt UI's `dark` / `light` class on the slot is what sets its scheme, so
    // the class is the contract.
    expect(await slot({ backgroundColor: '#1F2937' })).toContain('dark')
    expect(await slot({ backgroundColor: '#FFF7ED' })).toContain('light')
    const onPage = await slot({})
    expect([onPage.contains('dark'), onPage.contains('light')]).toEqual([false, false])
  })

  it('is a band for a finished button alone in its slot, as the unfinished one is not', async () => {
    const wrapper = await mountBanner({ extras: { nodeId: 'ask-extras', elements: [{ type: 'button', part: { nodeId: 'e1', label: 'Αγορές', to: '/products' } }] } })

    await vi.waitFor(() => expect(wrapper.find('a[href="/products"]').exists()).toBe(true))
    expect(wrapper.find('section').exists()).toBe(true)
  })

  it.each([
    ['holds nothing', { nodeId: 'ask-extras' }],
    ['holds elements that draw nothing yet', { nodeId: 'ask-extras', elements: [{ type: 'badge', part: { nodeId: 'e1' } }, { type: 'button', part: { nodeId: 'e2', label: 'Αγορές' } }] }],
  ] satisfies Array<[string, ElementGroupProps]>)('is no band while its slot %s and it has no copy or button', async (_state, extras) => {
    const wrapper = await mountBanner({ extras })

    expect(wrapper.find('section').exists()).toBe(false)
  })
})
