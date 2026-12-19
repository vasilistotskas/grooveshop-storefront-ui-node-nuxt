/**
 * Microsoft Clarity's custom events and tags, so a recording can be found
 * by what the shopper did: bought something (`purchase`) or stopped at a
 * checkout step (`checkout_step`). The dashboard turns the event into a
 * smart event and the tag into a filter
 * (learn.microsoft.com/clarity/setup-and-installation/clarity-api).
 *
 * The script is registered once, behind the analytics consent, by
 * `setupClarityConsent` (`setups.ts`). This composable only talks to it,
 * as `useMetaPixel` does, and sends nothing unless the store has a Clarity
 * project and the shopper has allowed analytics: before then a call would
 * wait in the proxy's queue and be sent the moment they do (`useGA4`'s
 * `canTrack`). The shopper's choice alone decides, not the address
 * (`useConsentGranted`): the purchase is reported from the order's
 * confirmation page, whose address holds a secret.
 *
 * `trigger: 'manual'` and `bundle: false` are load-bearing here as in
 * `useMetaPixel`: unhead re-arms the trigger of every duplicate
 * `useScript` call, and one without a trigger would load the script before
 * the consent does.
 */
export function useClarity() {
  // Tenant-only, like the registration: a shared project would mix the
  // recordings of every merchant's shoppers.
  const projectId = useTenantStore().clarityProjectId
  const allowed = useConsentGranted('analytics_storage')

  const proxy = projectId && import.meta.client
    ? useScriptClarity({
      id: projectId,
      scriptOptions: { trigger: 'manual', bundle: false },
    }).proxy
    : undefined

  const canTrack = computed(() => !!proxy && allowed.value)

  /** The shopper bought something: the event the dashboard's smart event listens for. */
  const trackPurchase = () => {
    if (canTrack.value) proxy?.clarity('event', 'purchase')
  }

  /** The step of the checkout the shopper is on, as a tag to filter recordings by. */
  const setCheckoutStep = (step: string) => {
    if (canTrack.value) proxy?.clarity('set', 'checkout_step', step)
  }

  return { canTrack, trackPurchase, setCheckoutStep }
}
