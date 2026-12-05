import { describe, it, expect, beforeEach } from 'vitest'
import { defineComponent, h } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import MediaText from '~/components/PageSection/MediaText.vue'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'

describe('PageSection/MediaText', () => {
  beforeEach(() => {
    setTenant()
  })

  it('draws its heading and names the picture with it', async () => {
    const wrapper = await mountSuspended(MediaText, {
      route: false,
      props: { heading: 'Η ιστορία μας', image: { image: makeResolvedImage('media/demo/uploads/story.jpg') } },
    })

    expect(wrapper.get('h2').text()).toBe('Η ιστορία μας')
    expect(wrapper.get('img').attributes('alt')).toBe('Η ιστορία μας')
  })

  it('names the picture by its own description first', async () => {
    const wrapper = await mountSuspended(MediaText, {
      route: false,
      props: { heading: 'Η ιστορία μας', image: { image: makeResolvedImage('media/demo/uploads/story.jpg', 'Η ομάδα') } },
    })

    expect(wrapper.get('img').attributes('alt')).toBe('Η ομάδα')
  })

  it('gives a decorative picture an empty description', async () => {
    const wrapper = await mountSuspended(MediaText, {
      route: false,
      props: {
        heading: 'Η ιστορία μας',
        image: { image: makeResolvedImage('media/demo/uploads/story.jpg', 'Η ομάδα'), decorative: true },
      },
    })

    expect(wrapper.get('img').attributes('alt')).toBe('')
  })

  it('draws the text alone when the picture is gone', async () => {
    const wrapper = await mountSuspended(MediaText, {
      route: false,
      props: { heading: 'Η ιστορία μας', image: { image: { status: 'missing' } } },
    })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('h2').text()).toBe('Η ιστορία μας')
  })

  it('draws its primary button from the button part, and omits it without a label or link', async () => {
    const withButton = await mountSuspended(MediaText, {
      route: false,
      props: {
        heading: 'Η ιστορία μας',
        primaryButton: { label: 'Διαβάστε περισσότερα', to: '/about' },
      },
    })
    const withoutLink = await mountSuspended(MediaText, {
      route: false,
      props: {
        heading: 'Η ιστορία μας',
        primaryButton: { label: 'Διαβάστε περισσότερα' },
      },
    })

    const link = withButton.get('a')
    expect([link.text(), link.attributes('href')]).toEqual(['Διαβάστε περισσότερα', '/about'])
    expect(withoutLink.find('a').exists()).toBe(false)
  })

  it('marks its picture and button parts on the builder canvas only', async () => {
    const props = {
      heading: 'Η ιστορία μας',
      image: { nodeId: 'story-image', image: makeResolvedImage('media/demo/uploads/story.jpg') },
      primaryButton: { nodeId: 'story-primaryButton', label: 'Περισσότερα', to: '/about' },
    }
    const OnCanvas = defineComponent({
      setup() {
        provideBuilderPartMark()
        return () => h(MediaText, props)
      },
    })
    const onCanvas = await mountSuspended(OnCanvas, { route: false })
    const offCanvas = await mountSuspended(MediaText, { route: false, props })

    expect(onCanvas.get('img').element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('story-image')
    expect(onCanvas.get('a').element.closest(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)?.getAttribute(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe('story-primaryButton')
    expect(offCanvas.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('draws no heading without one', async () => {
    const wrapper = await mountSuspended(MediaText, { route: false, props: { body: 'Κείμενο' } })

    expect(wrapper.text()).toContain('Κείμενο')
    expect(wrapper.find('h2').exists()).toBe(false)
  })

  it('is absent with nothing to show', async () => {
    const wrapper = await mountSuspended(MediaText, { route: false, props: {} })

    expect(wrapper.find('section').exists()).toBe(false)
    expect(wrapper.text()).toBe('')
  })
})
