import { expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Button from '~/components/variants/webside/Logout/Button.vue'

const { api, add, log, checkSignOut } = await vi.hoisted(async () =>
  (await import('~~/test/helpers/signOut')).signOutMocks())
mockNuxtImport('$api', () => api)
mockNuxtImport('useToast', () => () => ({ add }))
mockNuxtImport('log', () => log)

it.each([401, 500])('handles the sign-out response %i through the shared flow', async (status) => {
  await checkSignOut(status, async () => {
    const wrapper = await mountSuspended(Button, { route: '/' })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    wrapper.unmount()
  })
  expect(useState('auth:userInitiatedLogout').value).toBe(status === 401)
})
