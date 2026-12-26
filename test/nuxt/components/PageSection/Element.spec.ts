import { mountSuspended } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import Element from '~/components/PageSection/Element.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * Every element draws as the Nuxt UI component its type maps to, in every
 * design of the platform, inside a section that holds it and gives it its look.
 */
const PLATFORM_PATH = 'https://assets.platform.test/media_stream-image'
const BADGE_LOOK: ElementLook = { color: 'neutral', variant: 'subtle', size: 'sm' }
const SEPARATOR_LOOK: ElementLook = { color: 'neutral', size: 'xs', type: 'solid', orientation: 'horizontal', position: 'center' }
const ALERT_LOOK: ElementLook = { color: 'info', variant: 'soft' }
const AVATAR_LOOK: ElementLook = { color: 'neutral', size: 'md' }
const BUTTON_LOOK: ElementLook = { color: 'secondary', variant: 'outline', size: 'lg' }

/** A section of the page holding one element. */
function section(type: string, part: UiPart | undefined, look: ElementLook | undefined, placement: PageSectionPlacement = 'top') {
  return defineComponent({
    setup: () => {
      providePageSectionPlacement(placement)
      return () => h('section', { 'data-test': 'section' }, [h(Element, { type, part, look })])
    },
  })
}

const mountElement = (type: string, part: UiPart | undefined, look: ElementLook | undefined, placement?: PageSectionPlacement) =>
  mountSuspended(section(type, part, look, placement), { route: false })

describe.each([
  ['the default design', 'test'],
  ['webside', 'webside'],
  ['ekfyseosfyteias', 'ekfyseosfyteias'],
])('an element in %s', (_design, schemaName) => {
  beforeEach(() => {
    useRuntimeConfig().public.mediaStreamPath = PLATFORM_PATH
    setTenant({ schemaName, assetsDomain: '' })
  })

  it('draws a badge with its label, its icon and its look', async () => {
    const wrapper = await mountElement('badge', { label: 'Νέο', icon: 'i-lucide-star', color: 'success' }, BADGE_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-slot="base"]').exists()).toBe(true))
    const badge = wrapper.get('[data-slot="base"]')
    expect(badge.text()).toBe('Νέο')
    expect(badge.find('[data-slot="leadingIcon"]').exists()).toBe(true)
    expect(wrapper.findComponent({ name: 'UBadge' }).props()).toMatchObject({ color: 'success', variant: 'subtle', size: 'sm' })
  })

  it('draws a badge\'s icon after its label when it is set to trail', async () => {
    const wrapper = await mountElement('badge', { label: 'Νέο', icon: 'i-lucide-star', trailing: true }, BADGE_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-slot="trailingIcon"]').exists()).toBe(true))
    expect(wrapper.find('[data-slot="leadingIcon"]').exists()).toBe(false)
  })

  it('draws a separator with its label, in the line style set', async () => {
    const wrapper = await mountElement('separator', { label: 'Ή', type: 'dashed' }, SEPARATOR_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-slot="root"]').exists()).toBe(true))
    expect(wrapper.get('[data-slot="label"]').text()).toBe('Ή')
    expect(wrapper.findComponent({ name: 'USeparator' }).props()).toMatchObject({ type: 'dashed', color: 'neutral', orientation: 'horizontal' })
  })

  it('draws an alert with its title, its description and its icon', async () => {
    const wrapper = await mountElement('alert', { title: 'Καθυστέρηση', description: 'Οι παραγγελίες αποστέλλονται σε 5 ημέρες.', icon: 'i-lucide-info' }, ALERT_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-slot="root"]').exists()).toBe(true))
    expect(wrapper.get('[data-slot="title"]').text()).toBe('Καθυστέρηση')
    expect(wrapper.get('[data-slot="description"]').text()).toBe('Οι παραγγελίες αποστέλλονται σε 5 ημέρες.')
    expect(wrapper.find('[data-slot="icon"]').exists()).toBe(true)
  })

  it('draws an avatar\'s picture from the media of the store, with its description', async () => {
    const wrapper = await mountElement('avatar', { src: makeResolvedImage('media/shop_a/uploads/team/anna.jpg', 'Άννα'), size: 'lg' }, AVATAR_LOOK)

    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
    const image = wrapper.get('img')
    // Through the media service, from the platform origin (the store has no assets domain of its own), never the storefront's own.
    expect(image.attributes('src')).toMatch(new RegExp(`^${PLATFORM_PATH}/media/shop_a/uploads/team/anna\\.jpg/`))
    expect(image.attributes('alt')).toBe('Άννα')
  })

  it('draws an avatar\'s text when it has no picture', async () => {
    const wrapper = await mountElement('avatar', { text: 'ΑΠ' }, AVATAR_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-slot="fallback"]').exists()).toBe(true))
    expect(wrapper.get('[data-slot="fallback"]').text()).toBe('ΑΠ')
  })

  it('draws a button as a link with its label, its icon and its look', async () => {
    const wrapper = await mountElement('button', { label: 'Δες τα όλα', to: '/products', icon: 'i-lucide-star', color: 'success' }, BUTTON_LOOK)

    await vi.waitFor(() => expect(wrapper.find('a').exists()).toBe(true))
    expect(wrapper.get('a').attributes('href')).toBe('/products')
    expect(wrapper.get('a').text()).toBe('Δες τα όλα')
    // Nuxt UI draws a button's colour only as classes, so the colour's name in
    // them is the contract.
    expect(wrapper.get('a').classes().join(' ')).toContain('success')
  })

  it('draws a button with no link as nothing', async () => {
    const wrapper = await mountElement('button', { label: 'Δες τα όλα' }, BUTTON_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-test="section"]').exists()).toBe(true))
    expect(wrapper.find('a, button').exists()).toBe(false)
  })

  it('draws an image at its own size, as a link when it has a description to name it', async () => {
    const picture = makeResolvedImage('media/shop_a/uploads/team/shop.jpg', 'Η βιτρίνα')
    const wrapper = await mountElement('image', { image: picture, link: '/about' }, undefined)

    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
    expect(wrapper.get('img').attributes('alt')).toBe('Η βιτρίνα')
    expect(wrapper.get('img').attributes('width')).toBe('1600')
    expect(wrapper.get('a').attributes('href')).toBe('/about')
  })

  it.each([['above-header', 'eager'], ['top', 'lazy'], ['below-content', 'lazy']] as const)('asks for a picture placed %s in the %s way, its room kept', async (placement, loading) => {
    const wrapper = await mountElement('image', { image: makeResolvedImage('media/shop_a/uploads/team/shop.jpg', 'Η βιτρίνα') }, undefined, placement)

    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
    const { loading: drawn, width, height } = wrapper.get('img').attributes()
    expect({ drawn, width, height }).toEqual({ drawn: loading, width: '1600', height: '900' })
  })

  it('draws a picture with no description as no link', async () => {
    const wrapper = await mountElement('image', { image: makeResolvedImage('media/shop_a/uploads/team/shop.jpg'), link: '/about' }, undefined)

    await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('draws nothing for a part that is hidden', async () => {
    const wrapper = await mountElement('badge', undefined, BADGE_LOOK)

    await vi.waitFor(() => expect(wrapper.find('[data-test="section"]').exists()).toBe(true))
    expect(wrapper.get('[data-test="section"]').text()).toBe('')
    expect(wrapper.get('[data-test="section"]').find('*').exists()).toBe(false)
  })
})
