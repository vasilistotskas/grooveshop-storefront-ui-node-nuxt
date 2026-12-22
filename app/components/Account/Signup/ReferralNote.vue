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
    :description="t('friend_points', { points: n(invitation.friendPoints) })"
  />
</template>

<i18n lang="yaml">
el:
  friend_points: "Έχεις πρόσκληση: {points} πόντοι με την πρώτη σου ολοκληρωμένη παραγγελία, αν δεν έχεις ξαναγοράσει από εμάς. Όχι όμως για παράδοση σε διεύθυνση που χρησιμοποιεί αυτός που σε προσκάλεσε ή άλλος φίλος του που έχει ήδη επιβραβευτεί."
en:
  friend_points: "You were invited: {points} points with your first completed order, if you have not ordered from us before. Not for a delivery to an address used by the person who invited you, or by a friend of theirs who was already rewarded."
</i18n>
