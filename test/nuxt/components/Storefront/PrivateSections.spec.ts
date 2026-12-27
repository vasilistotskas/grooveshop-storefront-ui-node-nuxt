import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import PrivateSections from '~/components/Storefront/PrivateSections.vue'
import '~/components/PageSection/RichText.vue'
import '~/components/PageSection/HeroBanner.vue'
import '~/components/PageSection/MediaText.vue'
import '~/components/PageSection/CtaBanner.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'

/**
 * The store's sections of a private page: whatever they do, the page they stand
 * under is there, and only what may stand there is drawn.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$fetch', () => api)

// Two ways a section goes wrong: it never finishes, and it throws.
vi.mock('~/components/PageSection/MediaText.vue', async () => {
  const { defineComponent } = await import('vue')
  return { default: defineComponent({ setup: () => new Promise<never>(() => {}) }) }
})
vi.mock('~/components/PageSection/CtaBanner.vue', async () => {
  const { defineComponent } = await import('vue')
  return { default: defineComponent({ setup: () => {
    throw new Error('a fault in a section')
  } }) }
})

const text = (id: string) => makeBuilderSection({ id, componentType: 'rich_text', props: { content: `<p>${id}</p>` } })
const answer = (sections: BuilderSection[]) => ({ page: { sections } })
const mount = () => mountSuspended(defineComponent({
  setup: () => () => h('main', [h('p', 'the working part'), h(PrivateSections, { pageType: 'cart' })]),
}), { route: false })

afterEach(() => {
  vi.useRealTimers()
})

beforeEach(() => {
  clearNuxtData()
})

describe.each(['test', 'webside', 'ekfyseosfyteias'])('the sections of a private page in the design of %s', (schemaName) => {
  beforeEach(() => {
    setTenant({ schemaName })
  })

  it('stand below the working part, those of the short list alone, without a second breadcrumb', async () => {
    api.routes({ '/api/builder/pages/cart': answer([text('first'), makeBuilderSection({ id: 'hero', componentType: 'hero_banner', props: { heading: 'no hero here' } }), text('second')]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(wrapper.findAll('p').map(node => node.text())).toEqual(['the working part', 'first', 'second']))
    expect(wrapper.text()).not.toContain('no hero here')
    expect(wrapper.find('nav').exists()).toBe(false)
  })

  it('leave a video in a text a link, so no other site is on the page', async () => {
    api.routes({ '/api/builder/pages/cart': answer([makeBuilderSection({ id: 'video', componentType: 'rich_text', props: { content: '<p>Δείτε το</p><p><iframe src="https://www.youtube.com/embed/AAAAAAAAAAA"></iframe></p>' }, embeddedVideos: [{ videoId: 'AAAAAAAAAAA', madeForKids: false }] })]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(wrapper.text()).toContain('Δείτε το'))
    expect(wrapper.find('iframe, button.embed-facade').exists()).toBe(false)
    expect(wrapper.find('a[href*="AAAAAAAAAAA"]').exists()).toBe(true)
  })

  it('leave the page and each other as they are when one never finishes and one throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.routes({ '/api/builder/pages/cart': answer([
      text('first'),
      makeBuilderSection({ id: 'waits', componentType: 'media_text' }),
      makeBuilderSection({ id: 'throws', componentType: 'cta_banner' }),
      text('last'),
    ]) })
    const wrapper = await mount()
    await vi.waitFor(() => expect(wrapper.findAll('p').map(node => node.text())).toEqual(['the working part', 'first', 'last']))
  })
})

it('are given a second to arrive, and the page stays without them', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  // Node's own clock runs `AbortSignal.timeout`, which no fake timer reaches.
  const limits: number[] = []
  const late = new AbortController()
  vi.spyOn(AbortSignal, 'timeout').mockImplementation((milliseconds) => {
    limits.push(milliseconds)
    return late.signal
  })
  let answerNow = (_: unknown) => {}
  api.routes({ '/api/builder/pages/cart': () => new Promise((resolve) => {
    answerNow = resolve
  }) })
  const wrapper = await mount()
  await flushPromises()
  expect(limits).toContain(PRIVATE_SECTIONS_WITHIN_MS)

  late.abort(new DOMException('too late', 'TimeoutError'))
  await flushPromises()
  answerNow(answer([text('late')]))
  await flushPromises()
  expect(wrapper.text()).toBe('the working part')
})
