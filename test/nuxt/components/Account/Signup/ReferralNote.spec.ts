import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import ReferralNote from '~/components/Account/Signup/ReferralNote.vue'
import source from '~/components/Account/Signup/ReferralNote.vue?raw'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { makePublicValues } from '~~/test/fixtures/publicValues'

/**
 * The sign-up page's line for a shopper who arrived with an invitation the
 * browser keeps (`referral-code`, set by `server/middleware/7.referral.ts`).
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const texts = componentTexts(source, 'ReferralNote.vue')

function serve(friend = 50, referrer = 100) {
  api.routes({
    '/api/settings/public': {
      settings: {},
      values: makePublicValues({ loyaltyReferralFriendPoints: friend, loyaltyReferralReferrerPoints: referrer }),
    },
  })
}

async function read() {
  const wrapper = await mountSuspended(ReferralNote, { route: false })
  await flushPromises()
  return wrapper.text()
}

beforeEach(() => {
  clearNuxtData([STORE_SETTINGS_KEY])
  setTenantFeatures({ loyalty: true })
  document.cookie = 'referral-code=AB12CD34EF; path=/'
  serve()
})

afterEach(() => {
  document.cookie = 'referral-code=; path=/; max-age=0'
})

const kept = () => document.cookie.includes('referral-code=AB12CD34EF')

describe('Account/Signup/ReferralNote', () => {
  it('says what the invitation gives the shopper', async () => {
    expect(await read()).toBe(texts.t('friend_points', { points: '50' }))
    expect(kept()).toBe(true)
  })

  it.each([
    ['the store pays no reward', () => serve(0, 0)],
    ['only the friend who invited would be paid', () => serve(0, 100)],
    ['the loyalty feature is off', () => { setTenantFeatures({ loyalty: false }) }],
  ])('drops the kept invitation when %s', async (_when, arrange) => {
    arrange()

    await read()

    expect(kept()).toBe(false)
  })

  it('keeps the invitation while the settings cannot be read', async () => {
    api.routes({ '/api/settings/public': failWith(503) })

    expect(await read()).toBe('')
    expect(kept()).toBe(true)
  })

  it.each([
    ['the browser keeps no invitation', () => { document.cookie = 'referral-code=; path=/; max-age=0' }],
    ['the store pays no reward', () => serve(0, 0)],
    ['only the friend who invited would be paid', () => serve(0, 100)],
    ['the loyalty feature is off', () => { setTenantFeatures({ loyalty: false }) }],
  ])('says nothing when %s', async (_when, arrange) => {
    arrange()

    expect(await read()).toBe('')
  })
})
