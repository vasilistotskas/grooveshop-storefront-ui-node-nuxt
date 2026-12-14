import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import BuilderWhatsNew from '~/components/Builder/WhatsNew.vue'
import { failWith } from '~~/test/helpers/api'

/**
 * The editor's What's new button: it links to the store admin's What's new
 * page and shows how many entries this person has not read. It is a
 * convenience: a count that cannot be had hides the button and breaks nothing.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)

const URL = 'https://api.webside.gr/el/admin/releases/whats-new/'
const LABEL = 'Τι νέο υπάρχει'

const mountWith = async (answer: unknown) => {
  api.routes({ '/api/builder/whats-new': answer })
  const wrapper = await mountSuspended(BuilderWhatsNew, { route: false })
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  api.mockClear()
})

describe('the What\'s new button', () => {
  it('opens the admin\'s What\'s new page in a new tab and shows the unread count', async () => {
    const wrapper = await mountWith({ unread: 3, url: URL })

    const link = wrapper.get('a')
    expect(link.attributes('href')).toBe(URL)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.text()).toBe(LABEL)
    expect(wrapper.get('a').element.parentElement?.textContent).toMatch(/3$/)
  })

  it('shows no count when everything has been read, and still links', async () => {
    const wrapper = await mountWith({ unread: 0, url: URL })

    expect(wrapper.get('a').attributes('href')).toBe(URL)
    expect(wrapper.get('a').element.parentElement?.textContent).toBe(LABEL)
  })

  it('shows nothing when the count cannot be had', async () => {
    const wrapper = await mountWith(failWith(403, { detail: 'staff_token_scope' }))

    expect(wrapper.find('a').exists()).toBe(false)
  })
})
