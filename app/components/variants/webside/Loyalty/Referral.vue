<script lang="ts" setup>
/**
 * Webside's "invite a friend" card on the loyalty page; what it shows and does
 * is `useReferral`, shared with the default design's.
 */
const { t, n } = useStoreI18n('components/variants/webside/Loyalty/Referral')
const { terms, payee, visible, summary, loading, error, refresh, copied, copyValue, canShare, shareLink } = useReferral()

const termsValues = computed(() => ({
  referrer: n(terms.value?.referrerPoints ?? 0),
  friend: n(terms.value?.friendPoints ?? 0),
  max: n(terms.value?.maxFriends ?? 0),
}))
</script>

<template>
  <UCard v-if="visible">
    <template #header>
      <div class="flex items-center gap-2">
        <UIcon
          name="i-heroicons-gift"
          class="
            size-6 text-primary-600
            dark:text-primary-400
          "
        />
        <h2 class="text-lg font-semibold">
          {{ t('title') }}
        </h2>
      </div>
    </template>

    <div class="space-y-4">
      <div
        class="
          space-y-1 text-sm text-gray-600
          dark:text-gray-300
        "
      >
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

      <UAlert
        v-else-if="error"
        color="error"
        variant="soft"
        :title="t('error_loading')"
      >
        <template #actions>
          <UButton
            :label="t('retry')"
            color="error"
            variant="soft"
            @click="() => refresh()"
          />
        </template>
      </UAlert>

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
                :icon="copied === 'code' ? 'i-heroicons-check' : 'i-heroicons-clipboard-document'"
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
                :icon="copied === 'link' ? 'i-heroicons-check' : 'i-heroicons-clipboard-document'"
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
          icon="i-heroicons-share"
          @click="() => shareLink({ title: t('share_title'), text: t('share_text') })"
        />

        <dl class="flex flex-wrap gap-x-8 gap-y-2">
          <div class="flex flex-col">
            <dt
              class="
                text-sm text-gray-600
                dark:text-gray-300
              "
            >
              {{ t('rewarded_friends') }}
            </dt>
            <dd class="text-2xl font-bold">
              {{ n(summary.rewardedFriends) }}
            </dd>
          </div>
          <div class="flex flex-col">
            <dt
              class="
                text-sm text-gray-600
                dark:text-gray-300
              "
            >
              {{ t('points_earned') }}
            </dt>
            <dd class="text-2xl font-bold">
              {{ n(summary.pointsEarned) }}
            </dd>
          </div>
        </dl>
      </template>
    </div>
  </UCard>
</template>

<i18n lang="yaml">
el:
  title: Προσκαλέστε έναν φίλο
  terms_both: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σας, κερδίζετε {referrer} πόντους και ο φίλος σας {friend}.
  terms_referrer: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σας, κερδίζετε {referrer} πόντους.
  terms_friend: Όταν ολοκληρωθεί η πρώτη παραγγελία του φίλου σας, κερδίζει {friend} πόντους.
  new_customers: Ισχύει για φίλους που δεν έχουν ξαναγοράσει από εμάς.
  limit: "Μέγιστος αριθμός φίλων για τους οποίους κερδίζετε πόντους: {max}."
  same_address: "Δεν δίνονται πόντοι για παραγγελία σε διεύθυνση που χρησιμοποιείτε εσείς ή φίλος σας που έχει ήδη επιβραβευτεί."
  code: Ο κωδικός σας
  link: Ο σύνδεσμός σας
  copy_code: Αντιγραφή κωδικού
  copy_link: Αντιγραφή συνδέσμου
  copied_code: Ο κωδικός αντιγράφηκε.
  copied_link: Ο σύνδεσμος αντιγράφηκε.
  share: Κοινοποίηση
  share_title: Πρόσκληση
  share_text: Κάνε εγγραφή με τον σύνδεσμό μου.
  rewarded_friends: Φίλοι που σας έφεραν πόντους
  points_earned: Πόντοι από προσκλήσεις
  error_loading: Δεν μπορέσαμε να φορτώσουμε την πρόσκλησή σας.
  retry: Δοκιμάστε ξανά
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
  retry: Try again
</i18n>
