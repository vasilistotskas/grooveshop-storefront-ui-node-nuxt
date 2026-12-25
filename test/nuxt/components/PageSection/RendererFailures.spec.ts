import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { defineComponent, h, onErrorCaptured } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Renderer from '~/components/PageSection/Renderer.vue'
import type { AnchoredPageType } from '~~/shared/utils/staticLayoutRoutes'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'

const { Band, surface } = vi.hoisted(() => ({
  Band: {
    props: ['heading'],
    setup(props: { heading: string }) {
      if (props.heading === 'setup') throw new Error('a fault in setup')
      return () => {
        if (props.heading === 'render') throw new Error('a fault while drawing')
        return h('button', { onClick: () => Promise.reject(new Error('a fault in a click')) }, props.heading)
      }
    },
  },
  surface: vi.fn<() => BuilderSurface | null>(() => null),
}))
vi.mock('~/components/PageSection/CtaBanner.vue', () => ({ __esModule: true, default: Band }))
vi.mock('~/components/Storefront/Withdrawal.vue', () => ({ __esModule: true, default: Band }))
vi.mock('~/components/PageSection/Faq.vue', () => {
  throw new Error('a fault in a module')
})
mockNuxtImport('useBuilderSurface', () => surface)

const band = (heading: string, componentType = 'cta_banner') => makeBuilderSection({ id: 'band', componentType, props: { heading } })

/** A section on a page, and what the page and the error reports learn of its errors. */
async function draw(heading: string, componentType?: string, page?: AnchoredPageType) {
  const reached = vi.fn()
  const reported = vi.fn()
  const stop = useNuxtApp().hook('vue:error', error => reported((error as Error).message))
  const section = ref(band(heading, componentType))
  const wrapper = await mountSuspended(defineComponent({
    setup() {
      if (page) providePageAnchor(() => [section.value], page)
      onErrorCaptured((error) => {
        reached(error.message)
        return false
      })
      return () => h('main', [h(Renderer, { section: section.value }), h('p', 'the rest of the page')])
    },
  }), { route: false })
  await vi.dynamicImportSettled()
  await nextTick()
  onTestFinished(stop)
  return { wrapper, section, reached, reported }
}

describe('PageSection/Renderer, a section that fails', () => {
  beforeEach(() => {
    surface.mockReturnValue(null)
  })

  it.each([
    ['setup', 'a fault in setup'],
    ['render', 'a fault while drawing'],
  ])('takes only itself away when it fails in %s, and is reported', async (heading, message) => {
    const { wrapper, reached, reported } = await draw(heading)

    expect(wrapper.text()).toBe('the rest of the page')
    expect(reported.mock.calls).toEqual([[message]])
    expect(reached).not.toHaveBeenCalled()
  })

  it('hands the page the failure of its working part, without which there is no page', async () => {
    const { reached } = await draw('setup', 'withdrawal_form', 'withdrawal')

    expect(reached.mock.calls).toEqual([['a fault in setup']])
  })

  it.each([undefined, 'contact', 'products'] as const)('takes only itself away when it is the working part of another page (on %s)', async (page) => {
    const { wrapper, reached, reported } = await draw('setup', 'withdrawal_form', page)

    expect(wrapper.text()).toBe('the rest of the page')
    expect(reported.mock.calls).toEqual([['a fault in setup']])
    expect(reached).not.toHaveBeenCalled()
  })

  it('goes away when a change of it cannot be drawn', async () => {
    const { wrapper, section, reached } = await draw('Προσφορά')
    section.value = band('render')
    await nextTick()

    expect(wrapper.text()).toBe('the rest of the page')
    expect(reached).not.toHaveBeenCalled()
  })

  it('stays when a click on it fails, which is reported', async () => {
    const { wrapper, reached, reported } = await draw('Προσφορά')
    await wrapper.get('button').trigger('click')
    await vi.waitFor(() => expect(reported.mock.calls).toEqual([['a fault in a click']]))

    expect(wrapper.get('button').text()).toBe('Προσφορά')
    expect(reached).not.toHaveBeenCalled()
  })

  it('says so on the editor\'s preview when its module throws as it is loaded', async () => {
    surface.mockReturnValue('canvas')
    const { wrapper, reached, reported } = await draw('Ερωτήσεις', 'faq')

    await vi.waitFor(() => expect(wrapper.text()).toContain(useNuxtApp().$i18n.t('builder_canvas.section_failed.title')))
    expect(reported).toHaveBeenCalledOnce()
    expect(reached).not.toHaveBeenCalled()
  })

  it('keeps its place on the editor\'s preview, says so, and is drawn once put right', async () => {
    surface.mockReturnValue('canvas')
    const { wrapper, section } = await draw('setup')
    const mark = wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="band"]`)
    expect(mark.text()).toContain(useNuxtApp().$i18n.t('builder_canvas.section_failed.title'))

    section.value = band('Προσφορά')
    await nextTick()

    await vi.waitFor(() => expect(wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}="band"]`).text()).toBe('Προσφορά'))
  })
})
