<script lang="ts" setup>
/**
 * Loyalty Points Badge Component
 *
 * Displays potential loyalty points a user can earn by purchasing a product.
 * Shows tier bonus indicator when applicable.
 * Renders nothing when not authenticated, loading, on error, or when loyalty is disabled (silent failure).
 */

const props = defineProps<{
  productId: number
}>()

const { t } = useStoreI18n('components/variants/webside/Loyalty/PointsBadge')
const { loggedIn } = useUserSession()
const loyalty = useLoyalty()

// Django refuses the points of a store without loyalty.
const loyaltyEnabled = useStoreFeature('loyalty')
const shouldFetch = computed(() => loggedIn.value && loyaltyEnabled.value)
const { data: productPoints, status } = loyalty.fetchProductPoints(props.productId, shouldFetch)

const loading = computed(() => status.value === 'pending')
const shouldShow = computed(() => shouldFetch.value && productPoints.value != null)
</script>

<template>
  <!-- As tall as the guest's line it takes the place of (`GuestLoyaltyCTA`), so what is under it stays where it was. -->
  <div v-if="shouldFetch" class="flex min-h-12 items-center gap-2">
    <!-- Skeleton placeholder during loading -->
    <USkeleton v-if="loading" class="h-8 w-32" />

    <!-- Badge content -->
    <UBadge
      v-else-if="shouldShow && productPoints"
      color="secondary"
      size="lg"
      variant="soft"
      class="flex items-center gap-1.5"
    >
      <UIcon name="i-heroicons-star" class="size-4" />
      <span>{{ t('earn_points', { points: productPoints.potentialPoints }) }}</span>
    </UBadge>
  </div>
</template>

<i18n lang="yaml">
el:
  earn_points: "Κέρδισε {points} πόντους"
  tier_bonus: "Μπόνους βαθμίδας"
  tier_bonus_tooltip: "Εφαρμόστηκε πολλαπλασιαστής βαθμίδας"
en:
  earn_points: "Earn {points} points"
  tier_bonus: "Tier bonus"
  tier_bonus_tooltip: "Tier multiplier applied"
</i18n>
