import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import LoyaltyReferral from '~/components/Loyalty/Referral.vue'
import referralSource from '~/components/Loyalty/Referral.vue?raw'
import WebsideLoyaltyReferral from '~/components/variants/webside/Loyalty/Referral.vue'
import websideReferralSource from '~/components/variants/webside/Loyalty/Referral.vue?raw'
import { failWith } from '~~/test/helpers/api'
import { componentTexts } from '~~/test/helpers/componentTexts'
import { setTenantFeatures } from '~~/test/helpers/tenant'
import { trees } from '~~/test/helpers/trees'
import { makePublicValues } from '~~/test/fixtures/publicValues'

/**
 * "Invite a friend" on the loyalty page: shown only while the store pays for
 * referrals, in the store's own numbers, with the shopper's code and link.
 */
const api = await vi.hoisted(async () => (await import('~~/test/helpers/api')).createApiMock())
mockNuxtImport('$api', () => api)
mockNuxtImport('$fetch', () => api)

const session = vi.hoisted(() => ({ loggedIn: true }))
mockNuxtImport('useUserSession', () => () => ({
  loggedIn: ref(session.loggedIn),
  user: ref({ id: 7 }),
  session: ref({}),
  ready: ref(true),
  error: ref(null),
  fetch: vi.fn(),
  clear: vi.fn(),
}))

const SETTINGS = '/api/settings/public'
const REFERRAL = '/api/loyalty/referral'
const SUMMARY = {
  code: 'AB12CD34EF',
  shareUrl: 'https://test.local/account/signup?ref=AB12CD34EF',
  rewardedFriends: 3,
  pointsEarned: 250,
}

function serve({ referrer = 100, friend = 50, max = 5, summary = () => SUMMARY as unknown } = {}) {
  api.routes({
    [SETTINGS]: {
      settings: {},
      values: makePublicValues({
        loyaltyReferralReferrerPoints: referrer,
        loyaltyReferralFriendPoints: friend,
        loyaltyReferralMaxFriends: max,
      }),
    },
    [REFERRAL]: summary,
  })
}

/** Give the browser a share sheet: `useShare` looks for `canShare`. */
function shareSheet() {
  const share = vi.fn(async () => {})
  Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true })
  Object.defineProperty(navigator, 'share', { value: share, configurable: true })
  return share
}

beforeEach(() => {
  session.loggedIn = true
  clearNuxtData([STORE_SETTINGS_KEY, 'loyalty-referral'])
  setTenantFeatures({ loyalty: true })
  serve()
})

afterEach(() => {
  Reflect.deleteProperty(navigator, 'canShare')
  Reflect.deleteProperty(navigator, 'share')
})

const TEXTS = {
  default: componentTexts(referralSource, 'Referral.vue'),
  webside: componentTexts(websideReferralSource, 'Referral.vue'),
}

describe.each(trees(LoyaltyReferral, WebsideLoyaltyReferral))('$tree Loyalty/Referral', ({ tree, C }) => {
  const texts = TEXTS[tree]

  const mountCard = async () => {
    const wrapper = await mountSuspended(C, { route: false })
    await flushPromises()
    return wrapper
  }

  const shown = async () => {
    const wrapper = await mountCard()
    await vi.waitFor(() => expect(wrapper.find('input').exists()).toBe(true))
    return wrapper
  }

  it('states what each side gets in the store\'s numbers, the code, the link and what was earned', async () => {
    const wrapper = await shown()

    expect(wrapper.text()).toContain(texts.t('terms_both', { referrer: '100', friend: '50' }))
    expect(wrapper.text()).toContain(texts.t('new_customers'))
    expect(wrapper.text()).toContain(texts.t('same_address'))
    expect(wrapper.text()).toContain(texts.t('limit', { max: '5' }))
    expect(wrapper.findAll('input').map(input => input.element.value)).toEqual([SUMMARY.code, SUMMARY.shareUrl])
    expect(wrapper.findAll('dd').map(node => node.text())).toEqual(['3', '250'])
  })

  it('promises only the side the store pays', async () => {
    serve({ referrer: 0, friend: 50 })

    const wrapper = await shown()

    expect(wrapper.text()).toContain(texts.t('terms_friend', { friend: '50' }))
    expect(wrapper.text()).not.toContain(texts.t('limit', { max: '5' }))
  })

  it.each([
    ['pays no reward', () => serve({ referrer: 0, friend: 0 })],
    ['would pay only the referrer', () => serve({ referrer: 100, friend: 0 })],
    ['has the loyalty feature off', () => { setTenantFeatures({ loyalty: false }) }],
  ])('asks for no code and shows nothing while the store %s', async (_when, arrange) => {
    arrange()

    const wrapper = await mountCard()

    expect(wrapper.text()).toBe('')
    expect(api.callsTo(REFERRAL)).toEqual([])
  })

  it('hides when Django says referrals were switched off meanwhile', async () => {
    serve({ summary: failWith(404, { code: 'referral_off' }) })

    const wrapper = await mountCard()

    await vi.waitFor(() => expect(wrapper.text()).toBe(''))
    expect(api.callsTo(REFERRAL)).toHaveLength(1)
  })

  it('says the code did not load, and asks again', async () => {
    serve({ summary: failWith(503) })
    const wrapper = await mountCard()
    await vi.waitFor(() => expect(wrapper.text()).toContain(texts.t('error_loading')))
    serve()

    await wrapper.find('button').trigger('click')

    await vi.waitFor(() => expect(wrapper.find('input').exists()).toBe(true))
    expect(api.callsTo(REFERRAL)).toHaveLength(2)
  })

  it.each([
    ['copy_code', 'copied_code', SUMMARY.code],
    ['copy_link', 'copied_link', SUMMARY.shareUrl],
  ])('the %s button copies it and says so', async (label, said, value) => {
    const wrapper = await shown()
    const status = wrapper.get('[role="status"]')
    expect(status.text()).toBe('')

    await wrapper.get(`button[aria-label="${texts.t(label)}"]`).trigger('click')

    await vi.waitFor(() => expect(status.text()).toBe(texts.t(said)))
    expect(await navigator.clipboard.readText()).toBe(value)
  })

  it('never says a copy the browser refused was made', async () => {
    const wrapper = await shown()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new DOMException('Write permission denied.', 'NotAllowedError'))

    await wrapper.get(`button[aria-label="${texts.t('copy_code')}"]`).trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="status"]').text()).toBe('')
  })

  it('keeps saying what was copied while the next copy is still being written', async () => {
    const wrapper = await shown()
    const status = wrapper.get('[role="status"]')
    await wrapper.get(`button[aria-label="${texts.t('copy_code')}"]`).trigger('click')
    await vi.waitFor(() => expect(status.text()).toBe(texts.t('copied_code')))
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockReturnValue(new Promise(() => {}))

    await wrapper.get(`button[aria-label="${texts.t('copy_link')}"]`).trigger('click')
    await flushPromises()

    expect(write).toHaveBeenCalledTimes(1)
    expect(status.text()).toBe(texts.t('copied_code'))
  })

  it('offers the device\'s share sheet where the browser has one', async () => {
    const share = shareSheet()
    const wrapper = await shown()
    const button = wrapper.findAll('button').find(node => node.text() === texts.t('share'))

    await button!.trigger('click')

    expect(share).toHaveBeenCalledWith({
      title: texts.t('share_title'),
      text: texts.t('share_text'),
      url: SUMMARY.shareUrl,
    })
  })

  it('offers no share button where it has none', async () => {
    const wrapper = await shown()

    expect(wrapper.findAll('button').map(node => node.text())).not.toContain(texts.t('share'))
  })
})
