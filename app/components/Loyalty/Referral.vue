<script lang="ts" setup>
/**
 * "Invite a friend" on the loyalty page, only while the store pays for
 * referrals: what each side gets, the shopper's code and share link, and what
 * it has earned them (`useReferral`).
 */
const { t, n } = useStoreI18n('components/Loyalty/Referral')
const { terms, payee, visible, summary, loading, error, refresh, copied, copyValue, canShare, shareLink } = useReferral()

const termsValues = computed(() => ({
  referrer: n(terms.value?.referrerPoints ?? 0),
  friend: n(terms.value?.friendPoints ?? 0),
  max: n(terms.value?.maxFriends ?? 0),
}))
</script>

<template>
  <AccountSection
    v-if="visible"
    :title="t('title')"
  >
    <div class="flex flex-col gap-1 text-sm text-toned">
      <p>{{ t(`terms_${payee}`, termsValues) }}</p>
      <p>{{ t('new_customers') }}</p>
      <p v-if="terms?.referrerPoints">
        {{ t('limit', termsValues) }}
      </p>
      <p>{{ t('same_address') }}</p>
    </div>

    <USkeleton
      v-if="loading"
      class="h-32 w-full"
    />

    <AccountLoadError
      v-else-if="error"
      :message="t('error_loading')"
      @retry="() => refresh()"
    />

    <template v-else-if="summary">
      <div
        class="
          grid gap-4
          sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]
        "
      >
        <UFormField :label="t('code')">
          <UFieldGroup class="w-full">
            <UInput
              :model-value="summary.code"
              readonly
              class="w-full"
              :ui="{ base: 'font-mono' }"
            />
            <UButton
              :icon="copied === 'code' ? 'i-lucide-check' : 'i-lucide-copy'"
              :aria-label="t('copy_code')"
              color="neutral"
              variant="outline"
              @click="() => copyValue('code')"
            />
          </UFieldGroup>
        </UFormField>

        <UFormField :label="t('link')">
          <UFieldGroup class="w-full">
            <UInput
              :model-value="summary.shareUrl"
              readonly
              class="w-full"
            />
            <UButton
              :icon="copied === 'link' ? 'i-lucide-check' : 'i-lucide-copy'"
              :aria-label="t('copy_link')"
              color="neutral"
              variant="outline"
              @click="() => copyValue('link')"
            />
          </UFieldGroup>
        </UFormField>
      </div>

      <p
        role="status"
        class="sr-only"
      >
        {{ copied ? t(`copied_${copied}`) : '' }}
      </p>

      <UButton
        v-if="canShare"
        :label="t('share')"
        icon="i-lucide-share-2"
        class="self-start"
        @click="() => shareLink({ title: t('share_title'), text: t('share_text') })"
      />

      <dl class="flex flex-wrap gap-x-8 gap-y-2">
        <div class="flex flex-col">
          <dt class="text-xs text-muted">
            {{ t('rewarded_friends') }}
          </dt>
          <dd class="font-mono text-xl font-bold text-highlighted">
            {{ n(summary.rewardedFriends) }}
          </dd>
        </div>
        <div class="flex flex-col">
          <dt class="text-xs text-muted">
            {{ t('points_earned') }}
          </dt>
          <dd class="font-mono text-xl font-bold text-highlighted">
            {{ n(summary.pointsEarned) }}
          </dd>
        </div>
      </dl>
    </template>
  </AccountSection>
</template>

<i18n lang="yaml">
el:
  title: Προσκάλεσε έναν φίλο
  terms_both: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σου, κερδίζεις {referrer} πόντους και ο φίλος σου {friend}.
  terms_referrer: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σου, κερδίζεις {referrer} πόντους.
  terms_friend: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σου, κερδίζει {friend} πόντους.
  new_customers: Ισχύει για φίλους που δεν έχουν ξαναγοράσει από εμάς.
  limit: "Μέγιστος αριθμός φίλων για τους οποίους κερδίζεις πόντους: {max}."
  same_address: "Δεν δίνονται πόντοι για παραγγελία σε διεύθυνση που χρησιμοποιείς εσύ ή φίλος σου που έχει ήδη επιβραβευτεί."
  code: Ο κωδικός σου
  link: Ο σύνδεσμός σου
  copy_code: Αντιγραφή κωδικού
  copy_link: Αντιγραφή συνδέσμου
  copied_code: Ο κωδικός αντιγράφηκε.
  copied_link: Ο σύνδεσμος αντιγράφηκε.
  share: Κοινοποίηση
  share_title: Πρόσκληση
  share_text: Κάνε εγγραφή με τον σύνδεσμό μου.
  rewarded_friends: Φίλοι που σου έφεραν πόντους
  points_earned: Πόντοι από προσκλήσεις
  error_loading: Δεν μπορέσαμε να φορτώσουμε την πρόσκλησή σου.
en:
  title: Invite a friend
  terms_both: When your friend's first order is completed, you get {referrer} points and your friend gets {friend}.
  terms_referrer: When your friend's first order is completed, you get {referrer} points.
  terms_friend: When your friend's first order is completed, they get {friend} points.
  new_customers: For friends who have not ordered from us before.
  limit: "Most friends you can earn points for: {max}."
  same_address: "No points are given for an order to an address that you, or an already rewarded friend, use."
  code: Your code
  link: Your link
  copy_code: Copy code
  copy_link: Copy link
  copied_code: Code copied.
  copied_link: Link copied.
  share: Share
  share_title: Invitation
  share_text: Sign up with my link.
  rewarded_friends: Friends who earned you points
  points_earned: Points from invitations
  error_loading: We could not load your invitation.
</i18n>
