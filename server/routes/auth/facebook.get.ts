import { defineEventHandler, getQuery } from 'nuxt/server'

const facebookHandler = defineOAuthFacebookEventHandler({
  config: {
    clientId: process.env.NUXT_OAUTH_FACEBOOK_CLIENT_ID,
    clientSecret: process.env.NUXT_OAUTH_FACEBOOK_CLIENT_SECRET,
    scope: ['email', 'public_profile'],
    // Meta's Graph API, for every address of the flow; Django's
    // META_GRAPH_API_VERSION is the same one, so move the two together:
    // https://developers.facebook.com/docs/graph-api/changelog/versions/
    apiVersion: 'v27.0',
  },
  async onSuccess(event, { tokens }) {
    const oauthProcess = readAndClearOAuthProcess(event)
    return storeOAuthTokensAndRedirect(
      event,
      'facebook',
      tokens,
      process.env.NUXT_OAUTH_FACEBOOK_CLIENT_ID,
      oauthProcess,
    )
  },
  async onError(event, _error) {
    return redirectOAuthError(event, 'facebook')
  },
})

export default defineEventHandler(async (event) => {
  await requireSocialProvider(event, 'facebook')
  captureOAuthProcess(event, getQuery(event) as Record<string, string>)
  return facebookHandler(event)
})
