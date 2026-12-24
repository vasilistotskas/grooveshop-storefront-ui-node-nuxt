import { defineEventHandler, useRuntimeConfig } from 'nuxt/server'

/**
 * The signed-in shopper's referral code, share link and what it has earned.
 * Per user, so never cached. A store that pays nothing for referrals gets
 * Django's 404 `referral_off`.
 */
export default defineEventHandler(async (event) => {
  requireStoreFeature(event, 'loyalty')
  const config = useRuntimeConfig()
  const accessToken = await requireAllAuthAccessToken(event)

  try {
    const response = await useBackendFetch(event)(`${config.apiBaseUrl}/loyalty/referral`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    return await parseDataAs(response, zGetLoyaltyReferralResponse)
  }
  catch (error) {
    return handleError(event, error)
  }
})
