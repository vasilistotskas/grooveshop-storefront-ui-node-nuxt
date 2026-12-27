import { describe, expect, it, vi } from 'vitest'
import { mountSuspended, registerEndpoint } from '@nuxt/test-utils/runtime'
import { defineComponent, h } from 'vue'
import { UIcon } from '#components'

/**
 * An icon the app does not hold comes with the page or the menu that uses it,
 * and is drawn from there. This holds @nuxt/icon to reading the payload before
 * it asks the server (`keepIconDrawings`): an update that stops doing so fails
 * here. That a browser asks for nothing is `test/browser/icons.spec.ts`'s.
 */
/** A drawing that is not the set's own, so what is drawn can only have come with the page. */
const PATH = 'M1h3v4z'
const drawing = (name: string) => ({ [`lucide:${name}`]: { body: `<path d="${PATH}"/>`, width: 24, height: 24 } })
registerEndpoint('/api/builder/pages/with-icon', () => ({ page: { sections: [], icons: drawing('croissant') } }))
registerEndpoint('/api/builder/navigation', () => ({ header: [{ label: 'Τούρτες', to: '/products', icon: 'i-lucide-dessert' }], icons: drawing('dessert') }))
registerEndpoint('/api/builder/shared/link', () => ({
  pages: { 'page:shared': { sections: [], icons: drawing('donut') } },
  navigation: { header: [], icons: drawing('pizza') },
}))

const styles = () => [...document.querySelectorAll('style')].map(style => style.textContent).join('\n')
const drawn = (name: string) => styles().split('}').some(rule => rule.includes(`i-lucide\\:${name}`) && rule.includes(PATH))

describe('an icon the app does not hold', () => {
  it.each([
    ['a page', 'croissant', () => useBuilderSections('with-icon')],
    ['a menu', 'dessert', async () => {
      const { headerItems } = useNavigation()
      await vi.waitFor(() => expect(headerItems.value).not.toBeNull())
    }],
    ['a share link\'s page', 'donut', () => loadBuilderSharePreview('link', 'shared', 'el')],
    ['a share link\'s menu', 'pizza', () => loadBuilderSharePreview('link', 'shared', 'el')],
  ])('is drawn from what %s brought', async (_what, name, read) => {
    await mountSuspended(defineComponent({
      async setup() {
        await read()
        return () => h(UIcon, { name: `i-lucide-${name}` })
      },
    }), { route: false })

    await vi.waitFor(() => expect(drawn(name)).toBe(true))
  })
})
