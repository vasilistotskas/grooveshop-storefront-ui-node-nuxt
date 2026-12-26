import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import * as z from 'zod'
import { UApp } from '#components'
import BuilderIconPicker from '~/components/Builder/IconPicker.vue'
import BuilderSettingField from '~/components/Builder/SettingField.vue'
import { defineBlock } from '~~/shared/builder/defineBlock'
import { builderField } from '~~/shared/builder/fields'
import labels from '~~/app/builder/labels/el.json'
import postsGrid from '~/blocks/blog_posts_grid.block'
import navLink from '~/blocks/nav_link.block'
import newsletterSignup from '~/blocks/newsletter_signup.block'
import { realBlocks } from '~~/test/helpers/realBlocks'
import type { BlockDefinition } from '~~/shared/types/builder'
import { makeAsset } from '~~/test/fixtures/media'

/**
 * The image setting of the settings form: a block that declares a `media`
 * ref (no real block does yet) gets the library control, and the id it holds
 * is what the form stores. And the icon setting: the icon picker, never free
 * text.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const photoBand = defineBlock({
  type: 'photo_band',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['section'],
  schema: z.object({ image: builderField.ref('media', { onMissing: 'empty' }).optional() }),
})

beforeEach(() => {
  api.routes({ '/api/builder/media/4': makeAsset({ id: 4, path: 'https://assets.example.test/hero.jpg' }) })
})

const iconTile = defineBlock({
  type: 'icon_tile',
  purpose: 'A block for a test.',
  version: 1,
  kinds: ['section'],
  schema: z.object({ icon: builderField.icon().optional() }),
})

async function mount(settings: Record<string, unknown>, block: BlockDefinition = photoBand, path?: string) {
  const fields = builderSettingsFields(block)
  const field = path === undefined ? fields[0] : fields.find(candidate => candidate.path === path)
  const updates: Array<[string, unknown]> = []
  const wrapper = await mountSuspended(defineComponent({
    render: () => h(UApp, null, {
      default: () => h(BuilderSettingField, {
        blockType: block.type,
        field: field!,
        settings,
        errors: new Map(),
        disabled: false,
        onUpdate: (path: string, value: unknown) => updates.push([path, value]),
      }),
    }),
  }), { attachTo: document.body })
  await flushPromises()
  return { wrapper, updates }
}

describe('BuilderSettingField, an image setting', () => {
  it('draws the library control with the image it holds, not a number field', async () => {
    const { wrapper } = await mount({ image: 4 })

    expect(wrapper.text()).toContain('hero.jpg')
    expect(wrapper.find('input[type="number"]').exists()).toBe(false)
  })

  it('takes the image out of the settings when it is cleared', async () => {
    const { wrapper, updates } = await mount({ image: 4 })

    const clear = wrapper.findAll('button').find(node => node.text() === 'Αφαίρεση')!
    await clear.trigger('click')

    expect(updates).toEqual([['image', undefined]])
  })
})

describe('BuilderSettingField, an icon setting', () => {
  it('is the icon picker with the icon it holds, and no text field', async () => {
    const { wrapper, updates } = await mount({ icon: 'i-lucide-shield' }, iconTile)

    expect(wrapper.find('input[type="text"]').exists()).toBe(false)
    const picker = wrapper.getComponent(BuilderIconPicker)
    expect(picker.props()).toMatchObject({ value: 'i-lucide-shield', clearable: true, disabled: false })
    expect(picker.get('button').text()).toBe(labels.options.icon['i-lucide-shield'])
    expect(picker.get('.iconify').classes()).toContain('i-lucide:shield')

    picker.vm.$emit('update', 'i-lucide-cake')
    picker.vm.$emit('update', undefined)
    expect(updates).toEqual([['icon', 'i-lucide-cake'], ['icon', undefined]])
  })
})

describe('BuilderSettingField, an icon setting that must hold one', () => {
  it('does not let the icon be cleared', async () => {
    const needed = defineBlock({ type: 'icon_needed', purpose: 'A block for a test.', version: 1, kinds: ['section'], schema: z.object({ icon: builderField.icon() }) })

    const { wrapper } = await mount({ icon: 'i-lucide-shield' }, needed)

    expect(wrapper.getComponent(BuilderIconPicker).props('clearable')).toBe(false)
  })
})

/**
 * A help line follows the block, not the setting's name: the posts band's
 * icon line is its own, and a menu link's icon field shows none
 * (2026-11-13: it showed the posts band's).
 */
describe('BuilderSettingField, a help line', () => {
  it.each([
    ['the posts band', postsGrid, labels.blocks.blog_posts_grid.settings.icon.help],
    ['a menu link', navLink, undefined],
  ])('on %s’s icon field is its own', async (_case, block, help) => {
    const { wrapper } = await mount({}, block, 'icon')

    const shown = wrapper.find('[data-slot="help"]')
    expect(shown.exists() ? shown.text() : undefined).toBe(help)
  })
})

/**
 * The newsletter band's `topic`: a record setting of the kind `topic`, which
 * the record picker finds only when Django is asked for topics by name
 * (`kinds=topic`); a newsletter is no link target, so no link field offers one.
 */
describe('BuilderSettingField, a newsletter band\'s newsletter', () => {
  it('offers the record picker for newsletters, named and with its help line', async () => {
    api.routes({ '/api/builder/link-labels': { topic: { 7: { label: 'Εβδομαδιαίο', active: true } } } })

    const { wrapper } = await mount({ topic: 7 }, newsletterSignup, 'topic')

    expect(wrapper.get(`[aria-label="${labels.settings.topic.label}"]`).text()).toContain('Εβδομαδιαίο')
    expect(api.callsTo('/api/builder/link-labels')[0]!.options.query).toEqual({ topic: '7' })
    expect(wrapper.get('[data-slot="help"]').text()).toBe(labels.settings.topic.help)
    expect(wrapper.find('input[type="number"]').exists()).toBe(false)
  })

  it('stores the id of the newsletter picked, and takes it out when cleared', async () => {
    api.routes({
      '/api/builder/link-labels': { topic: { 7: { label: 'Εβδομαδιαίο', active: true } } },
      '/api/builder/link-search': { results: [{ kind: 'topic', id: 9, label: 'Συνταγές', slug: 'syntages', active: true }] },
    })
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const { wrapper, updates } = await mount({ topic: 7 }, newsletterSignup, 'topic')
      await wrapper.get(`[aria-label="${labels.settings.topic.label}"]`).trigger('click')
      await flushPromises()
      const input = document.querySelector<HTMLInputElement>('input[placeholder="Αναζήτηση με όνομα ή διεύθυνση"]')!
      input.value = 'συν'
      input.dispatchEvent(new Event('input'))
      await vi.advanceTimersByTimeAsync(BUILDER_LINK_SEARCH_DELAY_MS)
      await flushPromises()

      expect(api.callsTo('/api/builder/link-search')[0]!.options.query).toEqual({ q: 'συν', kinds: 'topic' })
      const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.includes('Συνταγές'))!
      option.click()
      await flushPromises()
      await wrapper.get(`button[aria-label="Καθαρισμός: ${labels.settings.topic.label}"]`).trigger('click')

      expect(updates).toEqual([['topic', 9], ['topic', undefined]])
    }
    finally {
      vi.useRealTimers()
    }
  })
})

describe('BuilderSettingField, a choice a block has its own name for', () => {
  it.each([
    ['page_feature', 'Πάνω από το κείμενο'],
    ['pricing_plans', 'Το ένα κάτω από το άλλο'],
  ])('calls the vertical %s what that block does with it', async (type, name) => {
    const { wrapper } = await mount({}, realBlocks.find(block => block.type === type)!, 'orientation')

    expect(wrapper.findAll('[data-slot="item"]').map(item => item.text())).toEqual(['Προεπιλογή', name])
  })
})

