<script lang="ts" setup>
/**
 * The line on the sign-up page, in every design, of a shopper who arrived with
 * a friend's invitation: it applies, and what it gives them
 * (`useReferralInvitation`).
 */
const { t, n } = useStoreI18n('components/Account/Signup/ReferralNote')
const invitation = useReferralInvitation()
</script>

<template>
  <UAlert
    v-if="invitation"
    color="success"
    variant="soft"
    icon="i-lucide-user-plus"
    :description="invitation.friendPoints
      ? t('friend_points', { points: n(invitation.friendPoints) })
      : t('referrer_points')"
  />
</template>

<i18n lang="yaml">
el:
  friend_points: "Έχεις πρόσκληση: {points} πόντοι με την πρώτη σου ολοκληρωμένη παραγγελία, αν δεν έχεις ξαναγοράσει από εμάς."
  referrer_points: Έχεις πρόσκληση από φίλο, που κερδίζει πόντους με την πρώτη σου ολοκληρωμένη παραγγελία.
en:
  friend_points: "You were invited: {points} points with your first completed order, if you have not ordered from us before."
  referrer_points: A friend invited you, and earns points with your first completed order.
</i18n>
