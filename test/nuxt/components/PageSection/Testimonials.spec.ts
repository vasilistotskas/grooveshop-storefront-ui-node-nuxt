import { describe, it, expect, beforeEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { ResolvedImage } from '~~/shared/types/builderData'
import { setTenant } from '~~/test/helpers/tenant'
import { makeResolvedImage } from '~~/test/fixtures/media'
import Testimonials from '~/components/PageSection/Testimonials.vue'

type Item = { name: string, text: string, avatarImage?: ResolvedImage }

const PLATFORM_PATH = 'https://assets.platform.test/media_stream-image'
const PHOTO = 'media/shop/uploads/builder/maria.jpg'
const PHOTO_URL = `${PLATFORM_PATH}/${PHOTO}/80/80/cover/entropy/transparent/0/100.avif`

const mountReviews = (items: Item[]) => mountSuspended(Testimonials, { route: false, props: { items } })
const QUOTE = { name: 'Μαρία', text: 'Πολύ καλό' }

describe('PageSection/Testimonials photo', () => {
  beforeEach(() => {
    useRuntimeConfig().public.mediaStreamPath = PLATFORM_PATH
    setTenant({ assetsDomain: '' })
  })

  it('draws the photograph through the media service, described by its asset', async () => {
    const wrapper = await mountReviews([{ ...QUOTE, avatarImage: makeResolvedImage(PHOTO, 'Η Μαρία γελά') }])

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(PHOTO_URL)
    expect(img.attributes('alt')).toBe('Η Μαρία γελά')
  })

  it('names the photograph by the person when the asset has no description', async () => {
    const wrapper = await mountReviews([{ ...QUOTE, avatarImage: makeResolvedImage(PHOTO) }])

    const img = wrapper.get('img')
    expect(img.attributes('src')).toBe(PHOTO_URL)
    expect(img.attributes('alt')).toBe('Μαρία')
  })

  it('draws the initial when the photograph is gone', async () => {
    const wrapper = await mountReviews([{ ...QUOTE, avatarImage: { status: 'missing' } }])

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('[data-slot="fallback"]').text()).toBe('Μ')
  })

  it('draws the photograph from the own assets domain of the store when it has one', async () => {
    setTenant({ assetsDomain: 'assets.shop.test' })
    const wrapper = await mountReviews([{ ...QUOTE, avatarImage: makeResolvedImage(PHOTO, 'Η Μαρία') }])

    expect(wrapper.get('img').attributes('src')).toBe(
      `https://assets.shop.test/media_stream-image/${PHOTO}/80/80/cover/entropy/transparent/0/100.avif`,
    )
  })
})
