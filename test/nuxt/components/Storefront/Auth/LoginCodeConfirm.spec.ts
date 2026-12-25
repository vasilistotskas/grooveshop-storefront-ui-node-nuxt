import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import LoginCodeConfirm from '~/components/Storefront/Auth/LoginCodeConfirm.vue'
import WebsideLoginCodeConfirm from '~/components/variants/webside/Storefront/Auth/LoginCodeConfirm.vue'
import { makeDailyLimitError } from '~~/test/fixtures/allauth'
import { typeInBoxes } from '~~/test/helpers/codeBoxes'
import { setTenant } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

const { confirmLoginCode } = vi.hoisted(() => ({ confirmLoginCode: vi.fn() }))
mockNuxtImport('useAllAuthAuthentication', () => () => ({ confirmLoginCode, resendLoginCode: vi.fn() }))

/**
 * The page that takes the emailed sign-in code. Django lets the code live
 * 300 seconds (`ACCOUNT_LOGIN_BY_CODE_TIMEOUT`) and sends no figure, so
 * each design states it, while it asks for one.
 */
describe.each(trees(LoginCodeConfirm, WebsideLoginCodeConfirm))('$tree Storefront/Auth/LoginCodeConfirm', ({ C }) => {
  beforeEach(() => {
    setTenant()
  })

  it('says the code lasts five minutes', async () => {
    const wrapper = await mountSuspended(C, { route: '/account/login/code/confirm' })

    expect(wrapper.text()).toContain('5 λεπτά')
  })

  it('no longer asks for the code once those of the day are used up', async () => {
    confirmLoginCode.mockRejectedValue(makeDailyLimitError())
    const wrapper = await mountSuspended(C, { route: '/account/login/code/confirm' })

    await typeInBoxes(wrapper, '482913')
    await flushPromises()

    expect(wrapper.text()).toContain('Πολλοί λάθος κωδικοί για σήμερα')
    expect(wrapper.text()).not.toContain('λήγει')
    expect(wrapper.text()).not.toContain('Λήγει')
  })
})
