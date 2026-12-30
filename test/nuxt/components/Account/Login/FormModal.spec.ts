import { describe, it, expect, beforeEach, onTestFinished, vi } from 'vitest'
import { ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import LoginFormModal from '~/components/Account/Login/FormModal.vue'
import WebsideLoginFormModal from '~/components/variants/webside/Account/Login/FormModal.vue'
import { trees } from '~~/test/helpers/trees'

/**
 * Blog comments, post likes and product favourites open this dialog for
 * guests. Both designs use `useCloseOnSignIn` to close it as soon as the
 * session arrives and only then.
 */
const session = vi.hoisted(() => ({ loggedIn: undefined as unknown as { value: boolean } }))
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

beforeEach(() => {
  if (session.loggedIn) session.loggedIn.value = false
})

describe.each(trees(LoginFormModal, WebsideLoginFormModal))('$tree Account/Login/FormModal', ({ C, own }) => {
  const mountOpen = () => mountSuspended(C, {
    route: false,
    props: { modelValue: true },
    global: { stubs: { [own('AccountLoginForm')]: true } },
  })

  it('stays open while the visitor is a guest', async () => {
    const wrapper = await mountOpen()
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  })

  it('closes once the session arrives', async () => {
    const wrapper = await mountOpen()

    session.loggedIn.value = true
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })

  // A lazy dialog can mount after another tab signed the shopper in.
  it('closes at once when it mounts after the session arrived, and not again when the session ends', async () => {
    session.loggedIn.value = true
    const wrapper = await mountOpen()
    await flushPromises()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])

    session.loggedIn.value = false
    await flushPromises()

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })
})

describe('webside Account/Login/FormModal', () => {
  it.each([
    ['el', 'Σύνδεση', 'Συνδέσου για να συνεχίσεις', 'Κλείσιμο'],
    ['en', 'Sign in', 'Sign in to continue', 'Close'],
  ] as const)('speaks the page\'s language, its close button too (%s)', async (locale, title, description, close) => {
    const { $i18n } = useNuxtApp()
    await $i18n.setLocale(locale)
    onTestFinished(() => $i18n.setLocale('el'))
    const wrapper = await mountSuspended(WebsideLoginFormModal, { route: false, props: { modelValue: true }, global: { stubs: { WebsideAccountLoginForm: true } } })
    await flushPromises()

    const dialog = document.querySelector('[role="dialog"]')!
    const named = (attribute: string) => document.getElementById(dialog.getAttribute(attribute)!)?.textContent?.trim()
    expect([named('aria-labelledby'), named('aria-describedby')]).toEqual([title, description])
    dialog.querySelector<HTMLButtonElement>(`button[aria-label="${close}"]`)!.click()
    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
    wrapper.unmount()
  })
})
