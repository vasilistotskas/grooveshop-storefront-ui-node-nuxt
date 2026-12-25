import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UApp } from '#components'
import BuilderSettingsForm from '~/components/Builder/SettingsForm.vue'
import labels from '~/builder/labels/el.json'
import type { BlockDefinition } from '~~/shared/types/builder'
import { makeBuilderDocumentRow } from '~~/test/fixtures/builderDocument'
import { resetBuilderEditorStores } from '~~/test/helpers/builderEditor'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { setTenant } from '~~/test/helpers/tenant'
import { useBuilderAutosaveStore } from '~/stores/builderAutosave'

/**
 * The settings form offers the settings the store's design draws: where a
 * design's own component draws a block (`editor.designSettings`), a setting
 * it does not read is not offered, since changing it would change nothing.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const HOME = {
  ...makeBuilderDocumentRow(),
  draft: { sections: { news: { type: 'blog_posts_grid@3', settings: { posts: { mode: 'filter', ordering: 'newest', limit: 3 } } } }, order: ['news'] },
  i18n: {},
  draftCatalogueHash: 'h',
}

beforeEach(() => {
  resetBuilderEditorStores()
  api.routes({
    '/api/builder/documents': [makeBuilderDocumentRow()],
    [`/api/builder/documents/${encodeURIComponent('template:home')}`]: HOME,
  })
})

const realBlocks = new Map(builderEditorBlocks)

/** A store whose design draws `type` with a component of its own, which reads `settings` alone. */
function setDesignDrawing(type: string, settings: readonly string[]) {
  setTenant({ schemaName: 'own' })
  const block = realBlocks.get(type)!
  ;(builderEditorBlocks as Map<string, BlockDefinition>).set(type, { ...block, editor: { ...block.editor, designSettings: { own: settings } } })
}

afterEach(() => {
  setTenant()
  for (const [type, block] of realBlocks) (builderEditorBlocks as Map<string, BlockDefinition>).set(type, block)
})

async function mountForm(nodeId = 'news') {
  await useBuilderEditorStore().open('template:home')
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, { default: () => h(BuilderSettingsForm, { documentKey: 'template:home', nodeId }) }),
  }))
  await flushPromises()
  return wrapper
}

const label = (setting: keyof typeof labels.settings) => labels.settings[setting].label

describe('BuilderSettingsForm', () => {
  it('leaves out the settings a design\'s own component does not draw', async () => {
    setDesignDrawing('blog_posts_grid', ['heading', 'subheading', 'posts', 'seeAllButton'])
    const wrapper = await mountForm()

    expect(wrapper.text()).toContain(label('heading'))
    expect(wrapper.text()).toContain(label('posts'))
    expect(wrapper.text()).not.toContain(label('colorScheme'))
    expect(wrapper.text()).not.toContain(label('surface'))
    expect(wrapper.text()).not.toContain(label('phoneLayout'))
  })

  it('offers every setting in a store of the platform\'s design', async () => {
    setTenant({ schemaName: 'demo' })
    const wrapper = await mountForm()

    for (const setting of ['heading', 'posts', 'colorScheme', 'surface', 'phoneLayout'] as const) {
      expect(wrapper.text()).toContain(label(setting))
    }
  })
})

/**
 * A setting the design does not draw may still hold a value written before
 * (or in another design): Django checks every setting, a link's target must
 * exist to publish, so the form keeps such a setting reachable, apart, to be
 * cleared, with its problems on it. One with no value stays out.
 */
describe('BuilderSettingsForm, a setting the design does not draw that holds a value', () => {
  const formCopy = inlineCopy('app/components/Builder/SettingsForm.vue')
  const PROBLEM = { path: '/sections/news/settings/heading', code: 'too_long', message: 'Η επικεφαλίδα είναι πολύ μεγάλη.' }

  beforeEach(() => {
    setDesignDrawing('blog_posts_list', ['posts', 'loadMore'])
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [`/api/builder/documents/${encodeURIComponent('template:home')}`]: {
        ...HOME,
        draft: { sections: { news: { type: 'blog_posts_list@2', settings: { posts: { mode: 'filter', ordering: 'newest', limit: 6 }, heading: 'Νέα' } } }, order: ['news'] },
      },
    })
  })

  const undrawnGroup = (wrapper: Awaited<ReturnType<typeof mountForm>>) => wrapper.find('details')

  it('shows it apart, collapsed, and leaves out the ones that hold nothing', async () => {
    const wrapper = await mountForm()
    const group = undrawnGroup(wrapper)

    expect(group.exists()).toBe(true)
    expect(group.get('summary').text()).toBe(formCopy.undrawn.title)
    expect(group.attributes('open')).toBeUndefined()
    expect(group.text()).toContain(label('heading'))
    expect(wrapper.text()).not.toContain(label('subheading'))
    expect(wrapper.text()).not.toContain(label('colorScheme'))
  })

  it('clears it, and it leaves the form', async () => {
    const wrapper = await mountForm()
    useBuilderEditorStore().role = 'admin'
    await flushPromises()

    await undrawnGroup(wrapper).get(`button[aria-label="${formCopy.undrawn.clearNamed.replace('{name}', label('heading'))}"]`).trigger('click')
    await flushPromises()

    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.news!.settings).not.toHaveProperty('heading')
    expect(undrawnGroup(wrapper).exists()).toBe(false)
  })

  it('opens with the problem Django names on it', async () => {
    useBuilderAutosaveStore().$patch({ saves: { 'template:home': { state: 'invalid', attempt: 0, problems: [PROBLEM] } } })
    const wrapper = await mountForm()
    const group = undrawnGroup(wrapper)

    expect(group.attributes('open')).toBeDefined()
    expect(group.text()).toContain(PROBLEM.message)
  })
})

describe('BuilderSettingsForm, a static part whose slot offers only some of its element\'s settings', () => {
  const formCopy = inlineCopy('app/components/Builder/SettingsForm.vue')

  function routeHero(type: 'hero_banner@5' | 'hero_showcase@3', imageSettings: Record<string, unknown> = {}) {
    api.routes({
      '/api/builder/documents': [makeBuilderDocumentRow()],
      [`/api/builder/documents/${encodeURIComponent('template:home')}`]: {
        ...HOME,
        draft: {
          sections: {
            hero: {
              type,
              settings: {},
              blocks: { 'hero-image': { type: 'image@1', settings: imageSettings } },
              blockOrder: ['hero-image'],
            },
          },
          order: ['hero'],
        },
      },
    })
  }

  it('offers image, mobileImage and decorative on hero_banner\'s picture part, and no link', async () => {
    setTenant({ schemaName: 'demo' })
    routeHero('hero_banner@5')
    const wrapper = await mountForm('hero-image')

    expect(wrapper.text()).toContain(label('image'))
    expect(wrapper.text()).toContain(label('mobileImage'))
    expect(wrapper.text()).toContain(label('decorative'))
    expect(wrapper.text()).not.toContain(label('link'))
  })

  it('keeps an existing link on hero_banner\'s picture part in the collapsed undrawn group to be cleared', async () => {
    setTenant({ schemaName: 'demo' })
    routeHero('hero_banner@5', { link: { route: '/products' } })
    const wrapper = await mountForm('hero-image')
    const group = wrapper.find('details')

    expect(group.exists()).toBe(true)
    expect(group.attributes('open')).toBeUndefined()
    expect(group.text()).toContain(label('link'))
    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.blocks!['hero-image']!.settings)
      .toEqual({ link: { route: '/products' } })

    useBuilderEditorStore().role = 'admin'
    await flushPromises()
    await group.get(`button[aria-label="${formCopy.undrawn.clearNamed.replace('{name}', label('link'))}"]`).trigger('click')
    await flushPromises()

    expect(useBuilderEditorStore().opened['template:home']!.copy.draft.sections.hero!.blocks!['hero-image']!.settings)
      .not.toHaveProperty('link')
    expect(wrapper.find('details').exists()).toBe(false)
  })

  it('offers the link on hero_showcase\'s picture part', async () => {
    setTenant({ schemaName: 'demo' })
    routeHero('hero_showcase@3')
    const wrapper = await mountForm('hero-image')

    expect(wrapper.text()).toContain(label('link'))
    expect(wrapper.find('details').exists()).toBe(false)
  })
})
