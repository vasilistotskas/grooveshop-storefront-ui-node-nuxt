import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import type { Component } from 'vue'
import NewsletterConfirm from '~/components/Storefront/NewsletterConfirm.vue'
import WebsideNewsletterConfirm from '~/components/variants/webside/Storefront/NewsletterConfirm.vue'
import { failWith } from '~~/test/helpers/api'
import { inlineCopy } from '~~/test/helpers/inlineCopy'
import { trees } from '~~/test/helpers/trees'

/**
 * The page a confirmation email links to. Opening it must confirm
 * NOTHING (mail scanners prefetch links); the button POSTs the token,
 * and each of Django's answers — 200, 410, 400 — is its own state. One
 * `useNewsletterConfirm` serves both trees; the webside page words and
 * lays out its states its own way and moves no focus.
 */
const TOKEN = 'a'.repeat(64)
const CONFIRM_URL = `/api/subscriptions/confirm/${TOKEN}`

mockNuxtImport('useRoute', () => () => ({
  params: { token: TOKEN },
  query: {},
  path: `/newsletter/confirm/${TOKEN}`,
  fullPath: `/newsletter/confirm/${TOKEN}`,
  name: 'newsletter-confirm-token___el',
  meta: {},
  matched: [],
  hash: '',
}))

const session = await vi.hoisted(async () => {
  const { ref } = await import('vue')
  return { loggedIn: ref(false), user: ref<unknown>(null), session: ref({}), ready: ref(true) }
})
mockNuxtImport('useUserSession', () => () => ({
  ...session,
  error: ref(null),
  fetch: () => Promise.resolve(),
  clear: () => Promise.resolve(),
}))

const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

/** The component's own `<i18n>` copy (el), which the global `$i18n` cannot reach. */
const COPY = {
  confirmedTitle: 'Η εγγραφή σου επιβεβαιώθηκε',
  confirmedDescription: 'Από εδώ και πέρα θα λαμβάνεις το ενημερωτικό μας δελτίο.',
  confirmedTopic: 'Από εδώ και πέρα θα λαμβάνεις: Weekly News.',
  expiredTitle: 'Ο σύνδεσμος έληξε',
  invalidTitle: 'Μη έγκυρος σύνδεσμος',
  failed: 'Η επιβεβαίωση δεν ολοκληρώθηκε. Δοκίμασε ξανά σε λίγο.',
  confirm: 'Επιβεβαίωση εγγραφής',
  title: 'Επιβεβαίωση εγγραφής',
  prompt: 'Πάτησε το κουμπί για να ολοκληρώσεις την εγγραφή σου στο ενημερωτικό δελτίο.',
  shop: 'Ξεκίνα τις αγορές',
  topics: 'Διαχείριση θεμάτων',
  home: 'Στην αρχική',
}

let page: Component = NewsletterConfirm
/** The words of the tree under test: its own button and failure line. */
let words = { confirm: '', failed: '' }
const mountPage = () => mountSuspended(page, { route: false })

const confirmButton = (wrapper: Awaited<ReturnType<typeof mountPage>>) =>
  wrapper.findAll('button').find(b => b.text() === words.confirm)

async function pressConfirm(wrapper: Awaited<ReturnType<typeof mountPage>>) {
  await confirmButton(wrapper)!.trigger('click')
  await flushPromises()
}

describe.each(trees(NewsletterConfirm, WebsideNewsletterConfirm))('$tree NewsletterConfirm', ({ tree, C }) => {
  const defaultOnly = tree === 'default'
  const own = inlineCopy(`app/components/${defaultOnly ? '' : 'variants/webside/'}Storefront/NewsletterConfirm.vue`)

  beforeEach(() => {
    page = C
    words = { confirm: own.confirm, failed: own.failed }
    session.loggedIn.value = false
    api.routes({ [CONFIRM_URL]: { status: 'confirmed', topic: 'Weekly News' } })
  })

  it('confirms nothing on its own: it waits for the button', async () => {
    const wrapper = await mountPage()
    await flushPromises()

    expect(api.callsTo(CONFIRM_URL)).toEqual([])
    expect(confirmButton(wrapper)).toBeTruthy()
  })

  it.runIf(defaultOnly)('asks for the confirmation under the one h1 of the page', async () => {
    const wrapper = await mountPage()

    expect(wrapper.findAll('h1').map(h => h.text())).toEqual([COPY.title])
    expect(wrapper.text()).toContain(COPY.prompt)
  })

  it.runIf(defaultOnly)('offers the shop once confirmed, and the topics only to a signed-in shopper', async () => {
    const guest = await mountPage()
    await pressConfirm(guest)
    expect(guest.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([[COPY.shop, '/products']])

    session.loggedIn.value = true
    const member = await mountPage()
    await pressConfirm(member)
    expect(member.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([
      [COPY.shop, '/products'],
      [COPY.topics, '/account/subscriptions'],
    ])
  })

  it.runIf(defaultOnly)('sends an expired or invalid link home, not to the shop', async () => {
    api.routes({ [CONFIRM_URL]: failWith(410, { detail: 'x' }) })
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(wrapper.findAll('a').map(link => [link.text(), link.attributes('href')])).toEqual([[COPY.home, '/']])
  })

  it.runIf(defaultOnly)('POSTs the token and names the confirmed topic', async () => {
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(api.callsTo(CONFIRM_URL)).toEqual([{ url: CONFIRM_URL, options: { method: 'POST' } }])
    const status = wrapper.find('[role="status"]')
    expect(status.find('h1').text()).toBe(COPY.confirmedTitle)
    expect(status.find('p').text()).toBe(COPY.confirmedTopic)
    expect(confirmButton(wrapper)).toBeUndefined()
  })

  it.runIf(defaultOnly)('falls back to the generic confirmation when Django names no topic', async () => {
    api.routes({ [CONFIRM_URL]: { status: 'confirmed' } })
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(wrapper.find('[role="status"] p').text()).toBe(COPY.confirmedDescription)
  })

  it.runIf(defaultOnly).each([
    { status: 410, title: COPY.expiredTitle },
    { status: 400, title: COPY.invalidTitle },
  ])('shows its own final state on $status, without a retry button', async ({ status, title }) => {
    api.routes({ [CONFIRM_URL]: failWith(status, { detail: 'x' }) })
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(wrapper.find('[role="alert"] h1').text()).toBe(title)
    expect(confirmButton(wrapper)).toBeUndefined()
  })

  it('POSTs the token and moves to the confirmed state', async () => {
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(api.callsTo(CONFIRM_URL)).toEqual([{ url: CONFIRM_URL, options: { method: 'POST' } }])
    expect(wrapper.find('[role="status"]').exists()).toBe(true)
    expect(confirmButton(wrapper)).toBeUndefined()
  })

  it.each([410, 400])('ends on its own state on %i, without a retry button', async (status) => {
    api.routes({ [CONFIRM_URL]: failWith(status, { detail: 'x' }) })
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    expect(confirmButton(wrapper)).toBeUndefined()
  })

  it('keeps the button on any other failure, so the visitor can retry', async () => {
    api.routes({ [CONFIRM_URL]: failWith(503, { detail: 'x' }) })
    const wrapper = await mountPage()

    await pressConfirm(wrapper)

    expect(wrapper.find('[role="alert"]').text()).toBe(words.failed)
    await pressConfirm(wrapper)
    expect(api.callsTo(CONFIRM_URL)).toHaveLength(2)
  })

  it('sends one request however often the button is pressed while it is pending', async () => {
    let settle!: (value: unknown) => void
    api.routes({
      [CONFIRM_URL]: () => new Promise((resolve) => {
        settle = resolve
      }),
    })
    const wrapper = await mountPage()

    await confirmButton(wrapper)!.trigger('click')
    await confirmButton(wrapper)!.trigger('click')
    settle({ status: 'confirmed' })
    await flushPromises()

    expect(api.callsTo(CONFIRM_URL)).toHaveLength(1)
  })

  describe.runIf(defaultOnly)('focus after the button is pressed', () => {
    const mountAttached = async () => {
      const wrapper = await mountSuspended(NewsletterConfirm, { route: false, attachTo: document.body })
      await flushPromises()
      return wrapper
    }

    it('moves to the heading of the confirmed state, so it is read out', async () => {
      const wrapper = await mountAttached()

      await pressConfirm(wrapper)

      expect(document.activeElement).toBe(wrapper.get('h1').element)
      expect(wrapper.get('h1').attributes('tabindex')).toBe('-1')
    })

    it.each([410, 400])('moves to the heading of the %i state', async (status) => {
      api.routes({ [CONFIRM_URL]: failWith(status, { detail: 'x' }) })
      const wrapper = await mountAttached()

      await pressConfirm(wrapper)

      expect(document.activeElement).toBe(wrapper.get('h1').element)
    })

    it('moves to the failure message when the confirmation did not go through', async () => {
      api.routes({ [CONFIRM_URL]: failWith(503, { detail: 'x' }) })
      const wrapper = await mountAttached()

      await pressConfirm(wrapper)

      expect(document.activeElement).toBe(wrapper.get('[role="alert"]').element)
      expect(wrapper.get('[role="alert"]').attributes('tabindex')).toBe('-1')
    })
  })
})
