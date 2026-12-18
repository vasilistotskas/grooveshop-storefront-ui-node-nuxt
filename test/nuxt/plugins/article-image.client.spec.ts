import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UOverlayProvider } from '#components'
import Article from '~/components/Blog/Article.vue'
import WebsideContent from '~/components/variants/webside/Blog/BlogContent.vue'
import Prose from '~/components/variants/ekfyseosfyteias/Blog/Prose.vue'
import { setTenant } from '~~/test/helpers/tenant'

const source = 'https://api.store.test/media/blog/chart.png'
const full = 'https://assets.store.test/media_stream-image/media/blog/chart.png/1200/0/inside/entropy/transparent/0/100.avif'
const viewer = () => document.querySelector<HTMLImageElement>('[role="dialog"] img')

beforeEach(async () => {
  setTenant({ apiDomain: 'api.store.test', assetsDomain: 'assets.store.test' })
  await mountSuspended(UOverlayProvider, { route: false, attachTo: document.body })
})

describe.each([
  ['default', Article],
  ['webside', WebsideContent],
  ['ekfyseosfyteias', Prose],
] as const)('article images in %s', (_, Body) => {
  it('ignores linked and unrelated images and enlarges the unlinked photograph', async () => {
    const image = `<img src="${source}" alt="αβ" width="300" height="200">`
    const html = useHtmlContent().transformImages(`<a href="#chart">${image}</a>${image}`)
    const body = await mountSuspended(Body, { route: false, attachTo: document.body, props: { html } })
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
})
