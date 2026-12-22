/**
 * What the store pays for an invitation, or `null` while rewards are off
 * (`referralTerms`, Django's rule over the loyalty feature and the public
 * settings).
 */
export function useReferralTerms() {
  const loyaltyOn = useStoreFeature('loyalty')
  const { values } = useStoreSettings()
  return computed(() => referralTerms(values.value, loyaltyOn.value))
}

/**
 * The terms of the invitation this browser arrived with
 * (`server/middleware/7.referral.ts` keeps it), for the sign-up page to say it
 * applies; `null` without one, and while rewards are off.
 *
 * A kept invitation the store no longer rewards is dropped here, so the
 * signup does not send it. Settings that cannot be read say nothing about
 * the reward, and leave it.
 */
export function useReferralInvitation() {
  const terms = useReferralTerms()
  const { values } = useStoreSettings()
  const code = useCookie(REFERRAL_COOKIE)
  if (import.meta.client) {
    watchEffect(() => {
      if (code.value && values.value && !terms.value) code.value = null
    })
  }
  return computed(() => code.value ? terms.value : null)
}

/**
 * The signed-in shopper's referral card: the terms, their code, share link and
 * what it has earned, copying and the device's share sheet. One per page, for
 * the loyalty page of every design.
 *
 * Asked only while the store pays for referrals; Django's 404 (switched off
 * since the settings were read) hides the card like the store paying nothing.
 */
export function useReferral() {
  const terms = useReferralTerms()
  const { fetchReferral } = useLoyalty()
  const { data: summary, status, error, refresh } = fetchReferral(() => terms.value !== null)

  const visible = computed(() => terms.value !== null && error.value?.statusCode !== 404)

  /** Which sides the store pays, for the sentence that says so. */
  const payee = computed(() => {
    if (!terms.value) return null
    return terms.value.referrerPoints ? 'both' : 'friend'
  })

  const { copy, copied } = useClipboard({ legacy: true })
  const lastCopied = ref<'code' | 'link' | null>(null)
  async function copyValue(what: 'code' | 'link') {
    const value = what === 'code' ? summary.value?.code : summary.value?.shareUrl
    if (!value) return
    await copy(value)
    lastCopied.value = what
  }

  const { share, isSupported } = useShare()
  // `navigator.share` is unknown to the server render.
  const mounted = useMounted()
  const canShare = computed(() => mounted.value && isSupported.value)
  async function shareLink(text: { title: string, text: string }) {
    if (!summary.value) return
    try {
      await share({ ...text, url: summary.value.shareUrl })
    }
    catch (shareError) {
      // Closing the share sheet rejects too: nothing went wrong.
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return
      log.warn({ action: 'referral:share-failed', error: shareError })
    }
  }

  return {
    terms,
    payee,
    visible,
    summary,
    // `idle` too: the server renders before the browser asks.
    loading: computed(() => status.value === 'idle' || status.value === 'pending'),
    error,
    refresh,
    copied: computed(() => copied.value ? lastCopied.value : null),
    copyValue,
    canShare,
    shareLink,
  }
}
