import { describe, it, expect, beforeEach, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Renderer from '~/components/PageSection/Renderer.vue'
import CtaBanner from '~/components/PageSection/CtaBanner.vue'
import AboutContent from '~/components/variants/webside/PageSection/AboutContent.vue'
import { makeBuilderSection } from '~~/test/fixtures/builderPage'
import { setTenant } from '~~/test/helpers/tenant'
import { makeResolvedImage } from '~~/test/fixtures/media'

const { surface } = vi.hoisted(() => ({ surface: vi.fn<() => BuilderSurface | null>(() => null) }))
mockNuxtImport('useBuilderSurface', () => surface)

/**
 * The page-builder dispatcher: a section's `componentType` picks the
 * component through `componentRegistry` — the tenant's own
 * `<type>@<schema>` variant first — and the section's props are bound onto
 * it. Every registered section is a lazy component, so a test waits for its
 * import to land before looking for it.
 */
const section = (componentType: string, props: Record<string, unknown> = {}) =>
  makeBuilderSection({ componentType, props: { heading: 'Δωρεάν αποστολή', ...props } })

const mountSection = (value: BuilderSection) =>
  mountSuspended(Renderer, { route: false, props: { section: value } })

describe('PageSection/Renderer', () => {
  beforeEach(() => {
    setTenant({ schemaName: 'test' })
  })

  it('renders the registered section with its props', async () => {
    const wrapper = await mountSection(section('cta_banner', { description: 'Για αγορές άνω των 30 €' }))

    await vi.waitFor(() => expect(wrapper.findComponent(CtaBanner).exists()).toBe(true))
    expect(wrapper.findComponent(CtaBanner).props()).toMatchObject({
      heading: 'Δωρεάν αποστολή',
      description: 'Για αγορές άνω των 30 €',
    })
    expect(wrapper.find('h2').text()).toBe('Δωρεάν αποστολή')
  })

  it('marks the section with its node id on the editor\'s preview, in a wrapper that is no box', async () => {
    surface.mockReturnValue('canvas')

    const wrapper = await mountSection(section('cta_banner'))

    await vi.waitFor(() => expect(wrapper.findComponent(CtaBanner).exists()).toBe(true))
    const mark = wrapper.get(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`)
    expect(mark.attributes(BUILDER_CANVAS_NODE_ATTRIBUTE)).toBe(wrapper.props('section').id)
    expect(mark.classes()).toEqual(['contents'])
    expect(mark.find('h2').text()).toBe('Δωρεάν αποστολή')
    surface.mockReturnValue(null)
  })

  it('adds nothing to a shopper\'s page', async () => {
    const wrapper = await mountSection(section('cta_banner'))

    await vi.waitFor(() => expect(wrapper.findComponent(CtaBanner).exists()).toBe(true))
    expect(wrapper.find(`[${BUILDER_CANVAS_NODE_ATTRIBUTE}]`).exists()).toBe(false)
  })

  it('draws a section only one design has in that design, and nothing of it in the others', async () => {
    setTenant({ schemaName: 'webside' })
    const own = await mountSection(section('about_content'))
    await vi.waitFor(() => expect(own.findComponent(AboutContent).exists()).toBe(true))

    setTenant({ schemaName: 'test' })
    const other = await mountSection(section('about_content'))
    await vi.dynamicImportSettled()
    expect(other.findComponent(AboutContent).exists()).toBe(false)
  })

  describe.each([
    ['the default design', 'test'],
    ['webside', 'webside'],
  ])('a hero in %s', (_design, schemaName) => {
    const hero = section('hero_carousel', { slides: ['a', 'b'].map(name => ({ image: { image: makeResolvedImage(`media/demo/uploads/${name}.png`) }, primaryButton: { to: '/products' } })) })
    const mountAt = (placement?: 'top' | 'below-content') =>
      mountSuspended(Renderer, { route: false, props: { section: hero, ...(placement ? { placement } : {}) } })
    const firstImage = async (wrapper: Awaited<ReturnType<typeof mountAt>>) => {
      await vi.waitFor(() => expect(wrapper.find('img').exists()).toBe(true))
      return wrapper.find('img')
    }

    it('hints its first image as the LCP when the layout leads the page', async () => {
      setTenant({ schemaName })

      const image = await firstImage(await mountAt())

      expect(image.attributes('loading')).toBe('eager')
      expect(image.attributes('fetchpriority')).toBe('high')
    })

    it('loads it lazily, at normal priority, in a layout under the content of the page', async () => {
      setTenant({ schemaName })

      const image = await firstImage(await mountAt('below-content'))

      expect(image.attributes('loading')).toBe('lazy')
      expect(image.attributes('fetchpriority')).not.toBe('high')
    })
  })

  it.each([
    ['not Made For Kids', false, 'button.embed-facade'],
    ['Made For Kids', true, 'a.embed-facade'],
    ['not known', null, 'a.embed-facade'],
  ])('hands a rich text section the page\'s videos: one %s', async (_, madeForKids, facade) => {
    const value = makeBuilderSection({
      componentType: 'rich_text',
      props: { content: '<p><iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw"></iframe></p>' },
      embeddedVideos: [{ videoId: 'eIiZ-JHL5aw', madeForKids }],
    })

    const wrapper = await mountSection(value)

    await vi.waitFor(() => expect(wrapper.find('.embed-facade').exists()).toBe(true))
    expect(wrapper.findAll('.embed-facade').map(node => node.element.matches(facade))).toEqual([true])
  })

  it.each([
    ['canvas', ['Μόνο στον επεξεργαστή']],
    ['share', []],
    [null, []],
  ] as const)('says why a video opens on YouTube on the %s surface only', async (where, notes) => {
    surface.mockReturnValue(where)
    const value = makeBuilderSection({
      componentType: 'rich_text',
      props: { content: '<iframe src="https://www.youtube.com/embed/eIiZ-JHL5aw"></iframe>' },
    })

    const wrapper = await mountSection(value)

    await vi.waitFor(() => expect(wrapper.find('a.embed-facade').exists()).toBe(true))
    expect(wrapper.findAll('.embed-note').map(note => note.text().split(':')[0])).toEqual(notes)
    surface.mockReturnValue(null)
  })

  it('renders nothing for a section type it does not know', async () => {
    // A block type this build has no component for.
    const wrapper = await mountSection(section('no_such_section'))

    expect(wrapper.html()).toBe('<!--v-if-->')
  })
})
