/**
 * What the store pays for an invitation, or `null` while it pays nothing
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
 * applies; `null` without one, and while the store pays nothing.
 */
export function useReferralInvitation() {
  const terms = useReferralTerms()
  const code = useCookie(REFERRAL_COOKIE, { readonly: true })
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
    const { referrerPoints, friendPoints } = terms.value
    if (referrerPoints && friendPoints) return 'both'
    return referrerPoints ? 'referrer' : 'friend'
  })

  const { copy, copied } = useClipboard({ legacy: true })
  const lastCopied = ref<'code' | 'link' | null>(null)
  async function copyValue(what: 'code' | 'link') {
    const value = what === 'code' ? summary.value?.code : summary.value?.shareUrl
    if (!value) return
    lastCopied.value = what
    await copy(value)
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
