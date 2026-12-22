import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import LoyaltyReferral from '~/components/Loyalty/Referral.vue'
import Loyalty from '~/components/Storefront/Account/Loyalty.vue'
import WebsideLoyaltyReferral from '~/components/variants/webside/Loyalty/Referral.vue'
import WebsideLoyalty from '~/components/variants/webside/Storefront/Account/Loyalty.vue'

/** The loyalty page of every design carries its "invite a friend" card. */
describe.each([
  ['default', Loyalty, LoyaltyReferral],
  ['webside', WebsideLoyalty, WebsideLoyaltyReferral],
])('%s Storefront/Account/Loyalty', (_tree, Page, Card) => {
  it('mounts its design\'s referral card', async () => {
    // Stubs draw their slot: webside's page puts the cards inside its wrapper.
    const wrapper = await mountSuspended(Page, { route: false, shallow: true, global: { renderStubDefaultSlot: true } })

    expect(wrapper.findComponent(Card).exists()).toBe(true)
  })
})
