import { describe } from 'vitest'
import { setupDevServer, startFakeDjango } from '../helpers/e2e'
import { describeGiftCardProviders, giftCardProvidersUpstream } from './giftCardProviders'
import { blogCommentsUpstream, describeBlogComments } from './blogComments'
import { blogVideosUpstream, describeBlogVideos } from './blogVideos'
import { anonymousVisitorUpstream, describeAnonymousVisitor } from './anonymousVisitor'
import { cartRestoreUpstream, describeCartRestore } from './cartRestore'
import { describeNewsSitemap, newsSitemapUpstream } from './newsSitemap'
import { describePageAnchors, pageAnchorsUpstream } from './pageAnchors'
import { describePageRenders, pageRenderUpstream } from './pageRenders'
import { describeRegionsDown, regionsDownUpstream } from './regionsDown'
import { describeRequestId, requestIdUpstream } from './requestId'
import { describeSavedLanguage, savedLanguageUpstream } from './savedLanguage'
import { describeRedirects, redirectsUpstream } from './redirects'
import { describeReferral, referralUpstream } from './referral'
import { describeTenantLookups, tenantLookupsUpstream } from './tenantLookups'
import { describeShippingOptionsCache, shippingOptionsUpstream } from './shippingOptionsCache'
import { describeSitemapOutage, sitemapOutageUpstream } from './sitemapOutage'
import { describeSharePreview, sharePreviewUpstream } from './sharePreview'
import { describeSignOut, signOutUpstream } from './signOut'
import { describeSignupConsent, signupConsentUpstream } from './signupConsent'
import { PLATFORM_FALLBACK_HOST, describeSwrHostPropagation, swrProbeUpstream } from './swrHostPropagation'
import { describeTrackingParams, trackingParamsUpstream } from './trackingParams'

/**
 * The ONE dev server the e2e suites share.
 *
 * Booting it is most of the cost of this project (about 110s on a
 * developer machine, measured 2026-09-30), and two can never run at
 * once: every file runs in parallel, and @nuxt/cli refuses a second dev
 * server on the same root ("Another Nuxt dev server is already
 * running"), which failed whichever file booted second. So the suites
 * are modules registered here, against one fake Django that dispatches
 * each request to the suite that owns it. The cost: a boot failure
 * fails every suite at once — as it did before, since they booted the
 * same app.
 */
describe('storefront on a real dev server', async () => {
  const fakeDjango = await startFakeDjango((req, res, url) => {
    if (swrProbeUpstream(req, res, url)) return
    if (tenantLookupsUpstream(req, res, url)) return
    if (anonymousVisitorUpstream(req, res, url)) return
    if (signOutUpstream(req, res, url)) return
    if (signupConsentUpstream(req, res, url)) return
    if (savedLanguageUpstream(req, res, url)) return
    if (requestIdUpstream(req, res, url)) return
    if (redirectsUpstream(req, res, url)) return
    if (referralUpstream(req, res, url)) return
    if (cartRestoreUpstream(req, res, url)) return
    if (regionsDownUpstream(req, res, url)) return
    if (shippingOptionsUpstream(req, res, url)) return
    if (sitemapOutageUpstream(req, res, url)) return
    if (newsSitemapUpstream(req, res, url)) return
    if (blogCommentsUpstream(req, res, url)) return
    if (blogVideosUpstream(req, res, url)) return
    if (giftCardProvidersUpstream(req, res, url)) return
    if (sharePreviewUpstream(req, res, url)) return
    if (pageAnchorsUpstream(req, res, url)) return
    // Only counts; the page-render stub below still answers.
    trackingParamsUpstream(req, res, url)
    pageRenderUpstream(req, res, url)
  })

  await setupDevServer(fakeDjango, {
    NUXT_PUBLIC_DJANGO_HOST_NAME: PLATFORM_FALLBACK_HOST,
  })

  describePageRenders()
  describePageAnchors()
  describeSwrHostPropagation()
  describeAnonymousVisitor()
  describeTrackingParams()
  describeSignOut()
  describeSignupConsent()
  describeSavedLanguage()
  describeRequestId()
  describeRedirects()
  describeReferral()
  describeCartRestore()
  describeRegionsDown()
  describeShippingOptionsCache()
  describeTenantLookups()
  describeSitemapOutage()
  describeNewsSitemap()
  describeBlogComments()
  describeBlogVideos()
  describeGiftCardProviders()
  describeSharePreview()
})
