import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UOverlayProvider } from '#components'
import Article from '~/components/Blog/Article.vue'
import WebsideContent from '~/components/variants/webside/Blog/BlogContent.vue'
import Prose from '~/components/variants/ekfyseosfyteias/Blog/Prose.vue'
import { setTenant } from '~~/test/helpers/tenant'
import articleImagePlugin from '~/plugins/article-image.client'

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => null) }))
mockNuxtImport('useBuilderSurface', () => surface)
const run = () => (articleImagePlugin as unknown as () => void)()

const source = 'https://api.store.test/media/blog/chart.png'
const full = 'https://assets.store.test/media_stream-image/media/blog/chart.png/1200/0/inside/entropy/transparent/0/100.avif'
const viewer = () => document.querySelector<HTMLImageElement>('[role="dialog"] img')

beforeEach(async () => {
  setTenant({ apiDomain: 'api.store.test', assetsDomain: 'assets.store.test' })
  await mountSuspended(UOverlayProvider, { route: false, attachTo: document.body })
})

const BODIES: ReadonlyArray<readonly [string, typeof Article]> = [
  ['default', Article],
  ['webside', WebsideContent],
  ['ekfyseosfyteias', Prose],
]

describe.each(BODIES)('article images in %s', (_, Body) => {
  it('ignores linked and unrelated images and enlarges the unlinked photograph', async () => {
    const image = `<img src="${source}" alt="αβ" width="300" height="200">`
    const html = useHtmlContent().transformImages(`<a href="#chart">${image}</a>${image}`)
    const body = await mountSuspended(Body, { route: false, attachTo: document.body, props: { html, embeddedVideos: [] } })
    const outside = document.createElement('img')
    outside.src = source
    document.body.append(outside)
    outside.click()
    outside.remove()
    await body.get('a img').trigger('click')
    await flushPromises()
    expect(useOverlay().overlays.filter(overlay => overlay.isOpen)).toEqual([])

    await body.get('div > img').trigger('click')
    await vi.waitFor(() => expect(viewer()?.src).toBe(full))
    expect(viewer()?.alt).toBe('αβ')
    viewer()!.click()
    await flushPromises()
    expect(viewer()).toBeNull()
  })

  it('is a named button the keyboard opens with Enter or Space', async () => {
    const html = useHtmlContent().transformImages(`<img src="${source}" alt="αβ" width="300" height="200">`)
    const body = await mountSuspended(Body, { route: false, attachTo: document.body, props: { html, embeddedVideos: [] } })
    const image = body.get('img')
    expect([image.attributes('tabindex'), image.attributes('role'), image.attributes('aria-haspopup'), image.attributes('aria-label')])
      .toEqual(['0', 'button', 'dialog', useNuxtApp().$i18n.t('a11y.enlarge_image_named', { alt: 'αβ' })])

    await image.trigger('keydown', { key: 'a' })
    await flushPromises()
    expect(useOverlay().overlays.filter(overlay => overlay.isOpen)).toEqual([])

    for (const key of ['Enter', ' ']) {
      await image.trigger('keydown', { key })
      await vi.waitFor(() => expect(viewer()?.src).toBe(full))
      viewer()!.click()
      await vi.waitFor(() => expect(viewer()).toBeNull())
    }
  })
})

describe('on the page editor\'s canvas', () => {
  it('opens no viewer, since a click there selects the section', () => {
    const viewers = () => useOverlay().overlays.length
    surface.mockReturnValue('canvas')
    const before = viewers()
    run()
    expect(viewers()).toBe(before)

    surface.mockReturnValue(null)
    run()
    expect(viewers()).toBe(before + 1)
  })
})
