import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import MediaText from '~/components/PageSection/MediaText.vue'
import { makeResolvedAsset } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

const asset = makeResolvedAsset({ path: 'media/demo/uploads/curve.png', width: 960, height: 860, alt: 'Η καμπύλη' })
const image = { image: { status: 'ok' as const, value: asset } }

const mountText = (props: Record<string, unknown> = {}) =>
  mountSuspended(MediaText, { route: false, props: { heading: 'Η καμπύλη της λήθης', image, ...props } })

/** The icons drawn in the section, by name. */
const icons = (wrapper: VueWrapper) => wrapper.findAllComponents({ name: 'UIcon' }).map(icon => icon.props('name'))

beforeEach(() => {
  setTenant()
})

/** The choices of the picture, the points and the buttons, in both looks: each draws a component of its own. */
describe.each([['usual', undefined], ['magazine', 'magazine']] as const)('media_text in its %s look', (_name, look) => {
  it('crops the picture to the section\'s shape, or keeps all of it in its own proportions', async () => {
    const cropped = (await mountText({ look })).get('img')
    const whole = (await mountText({ look, imageFit: 'whole' })).get('img')

    expect(cropped.classes()).toContain('object-cover')
    expect(whole.classes()).not.toContain('object-cover')
    expect([whole.attributes('width'), whole.attributes('height')]).toEqual(['960', '860'])
  })

  it('puts no box behind a picture shown whole, which may be a drawing on nothing', async () => {
    expect((await mountText({ look: undefined, imageFit: 'whole' })).get('img').classes()).not.toContain('bg-elevated')
    expect((await mountText({ look: undefined })).get('img').classes()).toContain('bg-elevated')
  })

  it('puts the picture under the text, in one column', async () => {
    const wrapper = await mountText({ look, imageBelow: true })

    const picture = wrapper.get('img').element
    expect([picture, picture.parentElement!].some(element => element.classList.contains('order-last'))).toBe(true)
    expect(wrapper.findAll('.grid').some(grid => /md:grid-cols-2|auto-fit/.test(grid.attributes('class')!))).toBe(false)
  })

  it('draws the merchant\'s other buttons after the main one, and none with nowhere to go', async () => {
    const wrapper = await mountText({
      look,
      primaryButton: { label: 'Ξεκίνα', to: '/products' },
      buttons: [{ nodeId: 'b1', label: 'Μάθε περισσότερα', to: '/blog' }, { nodeId: 'b2', label: 'Χωρίς σύνδεσμο' }],
    })

    expect(wrapper.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([['Ξεκίνα', '/products'], ['Μάθε περισσότερα', '/blog']])
  })

  it('keeps them when the main one is hidden', async () => {
    const wrapper = await mountText({ look, buttons: [{ nodeId: 'b1', label: 'Μάθε περισσότερα', to: '/blog' }] })

    expect(wrapper.findAll('a').map(link => link.text())).toEqual(['Μάθε περισσότερα'])
  })

  it('marks each of them on the editor\'s preview', async () => {
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        provideBuilderMark()
        return () => h(MediaText, { look, heading: 'Η καμπύλη', buttons: [{ nodeId: 'b1', label: 'Μάθε', to: '/blog' }, { nodeId: 'b2', label: 'Δες', to: '/products' }] })
      },
    }), { route: false })

    expect(wrapper.findAll('a').map(link => link.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE))).toEqual(['b1', 'b2'])
  })

  it('titles a point and draws its own icon', async () => {
    const wrapper = await mountText({ look, bullets: [{ title: 'Ευελιξία', text: 'Όποτε θέλεις: και στο κινητό.', icon: 'i-lucide-truck' }] })

    const point = wrapper.get('li')
    expect(point.get('strong').text()).toBe('Ευελιξία')
    expect(point.text().replace(/\s+/g, ' ')).toMatch(/^Ευελιξία ?Όποτε θέλεις: και στο κινητό\.$/)
    expect(icons(wrapper)).toEqual(['i-lucide-truck'])
  })
})

it('marks a point without an icon of its own with a check, in the usual look alone', async () => {
  const drawn = async (look?: 'magazine') => icons(await mountText({ look, bullets: [{ text: 'Ένα σημείο' }] }))

  expect([await drawn(), await drawn('magazine')]).toEqual([['i-heroicons-check-circle'], []])
})
