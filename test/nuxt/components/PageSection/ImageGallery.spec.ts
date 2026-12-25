import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { ResolvedImage } from '~~/shared/types/builderData'
import { makeResolvedImage } from '~~/test/fixtures/media'
import { setTenant } from '~~/test/helpers/tenant'
import ImageGallery from '~/components/PageSection/ImageGallery.vue'

type Item = { image?: ResolvedImage, imageDecorative?: boolean, caption?: string }

describe.each([['usual', undefined], ['magazine', 'magazine']] as const)('image_gallery in its %s look', (_name, look) => {
  beforeEach(() => {
    setTenant()
  })

  const mountGallery = (items: Item[]) => mountSuspended(ImageGallery, { route: false, props: { items, look } })

  it.each([[2, 'md:grid-cols-2', 'sm:grid-cols-2'], [4, 'md:grid-cols-4', 'lg:grid-cols-4']])('draws %i columns on a desk when the operator chose them', async (columns, usual, magazine) => {
    const wrapper = await mountSuspended(ImageGallery, { route: false, props: { look, columns, items: [{ image: makeResolvedImage('media/demo/uploads/a.jpg') }] } })

    expect(wrapper.get('figure').element.parentElement!.classList.contains(look ? magazine : usual)).toBe(true)
  })

  it('shows a phone two pictures across, and one in the magazine look', async () => {
    const wrapper = await mountGallery([{ image: makeResolvedImage('media/demo/uploads/a.jpg') }])

    expect([...wrapper.get('figure').element.parentElement!.classList].filter(name => name.startsWith('grid-cols-'))).toEqual([look ? 'grid-cols-1' : 'grid-cols-2'])
  })

  it('draws each picture with the description of its image and its caption', async () => {
    const wrapper = await mountGallery([{ image: makeResolvedImage('media/demo/uploads/a.jpg', 'Μια ελιά'), caption: 'Το κτήμα' }])

    expect(wrapper.get('img').attributes('alt')).toBe('Μια ελιά')
    expect(wrapper.get('figcaption').text()).toBe('Το κτήμα')
  })

  it('draws a decorative picture with an empty description', async () => {
    const wrapper = await mountGallery([{ image: makeResolvedImage('media/demo/uploads/a.jpg', 'Μια ελιά'), imageDecorative: true }])

    expect(wrapper.get('img').attributes('alt')).toBe('')
  })

  it('leaves out a picture whose image is gone and keeps the rest', async () => {
    const wrapper = await mountGallery([
      { image: { status: 'missing' }, caption: 'Χαμένη' },
      { image: makeResolvedImage('media/demo/uploads/b.jpg', 'Μια ελιά') },
    ])

    expect(wrapper.findAll('img')).toHaveLength(1)
    expect(wrapper.text()).not.toContain('Χαμένη')
  })

  it('is absent when no picture can be drawn', async () => {
    const wrapper = await mountGallery([{ image: { status: 'failed' }, caption: 'Χαμένη' }])

    expect(wrapper.find('section').exists()).toBe(false)
    expect(wrapper.find('figure').exists()).toBe(false)
    expect(wrapper.text().trim()).toBe('')
  })
})
