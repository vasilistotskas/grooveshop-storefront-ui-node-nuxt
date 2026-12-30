import { describe, it, expect, beforeEach, vi } from 'vitest'
import { computed, ref } from 'vue'
import { DOMWrapper, flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { NavigationMenuItem } from '@nuxt/ui'
import type { CategoryMenuEntry } from '~/composables/useCategoryMenu'
import type { BlogCategoryMenuEntry } from '~/composables/useBlogCategoryMenu'
import ChromeMobileMenu from '~/components/Chrome/MobileMenu.vue'
import { setTenant, setTenantFeatures } from '~~/test/helpers/tenant'

/**
 * The phone menu: the shopper's way into their account, the catalogue
 * as a tree, and the header's other links. The slideover teleports to
 * `body`, so its content is read from the document.
 */
const { navigate, session } = vi.hoisted(() => ({
  navigate: vi.fn(),
  session: { loggedIn: undefined as any },
}))

mockNuxtImport('navigateTo', () => navigate)
// The page is idle at once, as it is a moment after a real page has loaded.
mockNuxtImport('onNuxtReady', () => (callback: () => void) => callback())
mockNuxtImport('useUserSession', () => () => {
  session.loggedIn ??= ref(false)
  return {
    loggedIn: session.loggedIn,
    user: ref(null),
    session: ref({}),
    ready: ref(true),
    error: ref(null),
    fetch: () => Promise.resolve(),
    clear: () => Promise.resolve(),
  }
})
const categories = ref<CategoryMenuEntry[]>([])
mockNuxtImport('useCategoryMenu', () => () => ({
  categories,
  hasCategories: computed(() => categories.value.length > 0),
}))

const topics = ref<BlogCategoryMenuEntry[]>([])
mockNuxtImport('useBlogCategoryMenu', () => () => ({
  blogCategories: topics,
  hasBlogCategories: computed(() => topics.value.length > 0),
}))

const stubs = {
  ChromeMobileMenuAccount: { template: '<div data-test="account" />' },
  TenantLogo: true,
  LanguageSwitcher: true,
}

/** The menu's own copy (el), which the global `$i18n` cannot reach. */
const COPY = { allInCharging: 'Όλα σε Φόρτιση', allArticles: 'Όλα τα άρθρα' }

const CHARGING: CategoryMenuEntry = {
  id: 1,
  slug: 'charging',
  label: 'Φόρτιση',
  to: '/products/category/1/charging',
  imagePath: '',
  imageAlt: '',
  productCount: 0,
  children: [{ id: 2, slug: 'cables', label: 'Καλώδια', to: '/products/category/2/cables', imagePath: '', imageAlt: '', productCount: 0, children: [] }],
}

/** The header's items as the navbar hands them over: Shop carries the catalogue. */
const ITEMS: NavigationMenuItem[] = [
  { label: 'Κατάστημα', to: '/products', children: [{ label: 'Φόρτιση', to: CHARGING.to }] },
  { label: 'Προσφορές', to: '/offers' },
  { label: 'Blog', to: '/blog' },
]

const body = () => new DOMWrapper(document.body)
const treeRow = (label: string) => body().findAll('[role="treeitem"]').find(row => row.text() === label)

async function openMenu(items: NavigationMenuItem[] = ITEMS) {
  const wrapper = await mountSuspended(ChromeMobileMenu, { route: false, props: { open: true, items }, global: { stubs } })
  await flushPromises()
  return wrapper
}

describe('Chrome/MobileMenu', () => {
  beforeEach(() => {
    categories.value = [CHARGING]
    topics.value = []
    if (session.loggedIn) session.loggedIn.value = false
    setTenant({ availableLocales: ['el'] })
  })

  it('sends a guest to sign in, and shows a member their account', async () => {
    await openMenu()
    expect(body().find('a[href="/account/login?next=/"]').exists()).toBe(true)
    expect(body().find('[data-test="account"]').exists()).toBe(false)
  })

  it('offers no sign-in on a store without customer accounts', async () => {
    setTenantFeatures({ customerAccounts: false })

    await openMenu()

    expect(body().find('a[href^="/account"]').exists()).toBe(false)
    expect(body().find('[data-test="account"]').exists()).toBe(false)
  })

  it('shows a member their account instead of the sign-in link', async () => {
    session.loggedIn.value = true

    await openMenu()

    expect(body().find('[data-test="account"]').exists()).toBe(true)
    expect(body().find('a[href^="/account/login"]').exists()).toBe(false)
  })

  it('opens a branch on its own category first, then its children', async () => {
    await openMenu()

    await treeRow('Φόρτιση')!.trigger('click')

    expect(body().findAll('[role="treeitem"]').map(row => row.text()))
      .toEqual(['Φόρτιση', COPY.allInCharging, 'Καλώδια'])
  })

  it('goes to a picked category and closes', async () => {
    const wrapper = await openMenu()
    await treeRow('Φόρτιση')!.trigger('click')

    await treeRow('Καλώδια')!.trigger('click')
    await flushPromises()

    expect(navigate).toHaveBeenCalledWith('/products/category/2/cables')
    expect(wrapper.emitted('update:open')).toEqual([[false]])
  })

  it('lists the header\'s other links, the catalogue entry replaced by the tree', async () => {
    await openMenu()

    const links = body().findAll('nav a').map(link => link.attributes('href'))
    expect(links).toEqual(['/offers', '/blog'])
  })

  // Mounting the panel in the tap's own task was most of the ~400 ms a tap
  // on the menu cost on a phone-class CPU (2026-10-19).
  it('mounts the panel, hidden, before it is first opened', async () => {
    await mountSuspended(ChromeMobileMenu, { route: false, props: { open: false, items: ITEMS }, global: { stubs } })
    await flushPromises()

    const dialog = body().find<HTMLElement>('[role="dialog"]')
    expect(dialog.findAll('nav a').map(link => link.attributes('href'))).toEqual(['/offers', '/blog'])
    expect(dialog.element.style.display).toBe('none')
  })

  it('asks for a member\'s account card only once the menu is opened', async () => {
    session.loggedIn.value = true
    const wrapper = await mountSuspended(ChromeMobileMenu, { route: false, props: { open: false, items: ITEMS }, global: { stubs } })
    await flushPromises()
    expect(body().find('[data-test="account"]').exists()).toBe(false)

    await wrapper.setProps({ open: true })
    await flushPromises()

    expect(body().find('[data-test="account"]').exists()).toBe(true)
  })

  it('draws no catalogue for a store without categories', async () => {
    categories.value = []

    await openMenu()

    expect(body().find('[role="tree"]').exists()).toBe(false)
  })

  it('lists the blog\'s topics, "all articles" first, in place of the Blog entry', async () => {
    topics.value = [{ id: 7, label: 'Κινητό', to: '/blog/category/7/mobile', icon: '', imagePath: '', postCount: 26 }]
    const items: NavigationMenuItem[] = [
      { label: 'Κατάστημα', to: '/products', children: [{ label: 'Φόρτιση', to: CHARGING.to }] },
      { label: 'Προσφορές', to: '/offers' },
      { label: 'Blog', to: '/blog', children: [{ label: 'Κινητό', to: '/blog/category/7/mobile' }] },
    ]

    await openMenu(items)

    const blog = body().find(`nav[aria-label="${useNuxtApp().$i18n.t('blog')}"]`)
    expect(blog.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([
      [COPY.allArticles, '/blog'],
      ['Κινητό26', '/blog/category/7/mobile'],
    ])
    // The section, then the header's other links, without the Blog entry it replaces.
    expect(body().findAll('nav a').map(link => link.attributes('href')))
      .toEqual(['/blog', '/blog/category/7/mobile', '/offers'])
  })

  it('draws no blog section while the blog has no topics', async () => {
    await openMenu()

    expect(body().find(`nav[aria-label="${useNuxtApp().$i18n.t('blog')}"]`).exists()).toBe(false)
  })
})
