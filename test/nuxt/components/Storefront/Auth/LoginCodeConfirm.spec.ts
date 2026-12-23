import { beforeEach, describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LoginCodeConfirm from '~/components/Storefront/Auth/LoginCodeConfirm.vue'
import WebsideLoginCodeConfirm from '~/components/variants/webside/Storefront/Auth/LoginCodeConfirm.vue'
import { setTenant } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'

/**
 * The page that takes the emailed sign-in code. Django lets the code live
 * 300 seconds (`ACCOUNT_LOGIN_BY_CODE_TIMEOUT`) and sends no figure, so
 * each design states it.
 */
describe.each(trees(LoginCodeConfirm, WebsideLoginCodeConfirm))('$tree Storefront/Auth/LoginCodeConfirm', ({ C }) => {
  beforeEach(() => {
    setTenant()
  })

  it('says the code lasts five minutes', async () => {
    const wrapper = await mountSuspended(C, { route: '/account/login/code/confirm' })

    expect(wrapper.text()).toContain('5 λεπτά')
  })
})
