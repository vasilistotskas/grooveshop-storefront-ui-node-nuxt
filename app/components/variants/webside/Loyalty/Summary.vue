<script lang="ts" setup>
const { t, locale } = useStoreI18n('components/variants/webside/Loyalty/Summary')
const { $i18n } = useNuxtApp()
const localePath = useLocalePath()

// Use Nuxt's useAsyncData pattern for SSR-safe data fetching with automatic caching
const loyalty = useLoyalty()
const { data: summary, status, error, refresh } = loyalty.fetchSummary()
const { data: tiers } = loyalty.fetchTiers()
const settings = useLoyaltySettings()

// Computed for loading state (compatible with existing template)
const loading = computed(() => status.value === 'pending')

// Get translated tier name and description
const tierName = computed(() =>
  (summary.value?.tier && extractTranslated(summary.value.tier, 'name', locale.value)) || null)

const tierDescription = computed(() =>
  (summary.value?.tier && extractTranslated(summary.value.tier, 'description', locale.value)) || null)

// The tiers in the order a shopper climbs them — the backend returns them
// ordered by required_level, but we guard with a sort in case that changes.
const orderedTiers = computed(() =>
  (tiers.value ?? []).toSorted((a, b) => a.requiredLevel - b.requiredLevel))

// The current tier's rank on that ladder, -1 without one (or before the
// tiers arrive).
const currentTierRank = computed(() => {
  const currentId = summary.value?.tier?.id
  return currentId ? orderedTiers.value.findIndex(tier => tier.id === currentId) : -1
})

// The next tier relative to the user's current one. Drives the "Unlock
// next" hint below the XP progress bar so users can see what they're
// working toward.
const nextTier = computed<LoyaltyTier | null>(() => {
  if (!tiers.value || !summary.value) return null
  // No current tier yet → the first tier is the next unlock. A current
  // tier missing from the list leaves no ladder to read the next one off.
  if (summary.value.tier && currentTierRank.value === -1) return null
  return orderedTiers.value[currentTierRank.value + 1] ?? null
})

const nextTierName = computed(() => {
  if (!nextTier.value) return null
  return extractTranslated(nextTier.value, 'name', locale.value)
})

// Quoted only while the store has tier multipliers on: a store without them
// must not advertise one.
const nextTierMultiplierBonus = computed(() => {
  if (!nextTier.value || !settings.value?.tierMultiplierEnabled) return null
  const multiplier = Number.parseFloat(String(nextTier.value.pointsMultiplier ?? '1'))
  if (!Number.isFinite(multiplier) || multiplier <= 1) return null
  return `+${Math.round((multiplier - 1) * 100)}%`
})

// The store's own redemption ratio (points per 1 EUR,
// `LOYALTY_REDEMPTION_RATIO_EUR`): undefined until the settings arrive,
// and for a ratio that redeems no points at all.
const redemptionRatio = computed(() => {
  const ratio = settings.value?.redemptionRatioEur
  return ratio && ratio > 0 ? ratio : undefined
})

// What the balance is worth at that ratio.
const formattedEur = computed(() => {
  if (!summary.value || !redemptionRatio.value) return null
  return $i18n.n(summary.value.pointsBalance / redemptionRatio.value, 'currency')
})

// Calculate XP progress percentage
const xpProgressPercentage = computed(() => {
  if (!summary.value) return 0
  if (summary.value.pointsToNextTier === null) return 100

  // Estimate total XP needed for next tier (this is approximate)
  const totalNeeded = summary.value.totalXp + summary.value.pointsToNextTier
  return Math.round((summary.value.totalXp / totalNeeded) * 100)
})

// A tier's colour by its rank on the ladder — bronze, silver, gold and
// platinum as Django seeds them, then a fifth — never by its name:
// merchants rename tiers and every locale names them differently
// (matching names missed the seeded "Ασημένιο" and "Πλατινένιο"
// outright). A ladder taller than the palette takes the brand colour.
const TIER_COLORS = ['warning', 'neutral', 'warning', 'info', 'secondary'] as const
const tierColor = computed(() => TIER_COLORS[currentTierRank.value] ?? 'primary')

const handleRetry = () => {
  refresh()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Loading State -->
    <div
      v-if="loading" class="
        grid gap-6
        md:grid-cols-2
      "
    >
      <USkeleton class="h-137.5" />
      <USkeleton class="h-137.5" />
    </div>

    <!-- Error State -->
    <UAlert
      v-else-if="error"
      color="error"
      variant="soft"
      :title="t('error_loading')"
      :description="error.message"
    >
      <template #actions>
        <UButton
          :label="t('retry')"
          color="error"
          variant="soft"
          @click="handleRetry"
        />
      </template>
    </UAlert>

    <!-- Summary Content -->
    <template v-else-if="summary">
      <!-- Two Column Layout: Points & Level/XP -->
      <div
        class="
          grid gap-6
          md:grid-cols-2
        "
      >
        <!-- LEFT: LOYALTY POINTS CARD -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon
                  name="i-heroicons-currency-dollar" class="
                    size-6 text-warning-600
                    dark:text-warning-400
                  "
                />
                <h3 class="text-lg font-semibold">
                  {{ t('points_section_title') }}
                </h3>
              </div>
              <UTooltip :text="t('points_tooltip')">
                <UIcon
                  name="i-heroicons-information-circle" class="
                    size-6 cursor-help text-gray-400
                  "
                />
              </UTooltip>
            </div>
          </template>

          <div class="space-y-6">
            <!-- Points Display with Hexagon -->
            <div class="flex flex-col items-center justify-center py-6">
              <div class="relative mb-4">
                <div
                  class="
                    absolute inset-0 rounded-full bg-warning-200 opacity-20
                    blur-2xl
                    dark:bg-warning-800
                  "
                />
                <div
                  class="
                    relative flex size-42 flex-col items-center justify-center
                    rounded-full bg-linear-to-br from-warning-50 to-warning-100
                    shadow-lg
                    dark:from-warning-950 dark:to-warning-900
                  "
                >
                  <!-- Hexagon SVG -->
                  <svg class="absolute inset-0 size-full" viewBox="0 0 100 100">
                    <defs>
                      <linearGradient id="pointsHexGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" style="stop-color:rgb(251, 191, 36);stop-opacity:0.3" />
                        <stop offset="100%" style="stop-color:rgb(245, 158, 11);stop-opacity:0.5" />
                      </linearGradient>
                    </defs>
                    <polygon
                      points="50,5 90,27.5 90,72.5 50,95 10,72.5 10,27.5"
                      fill="url(#pointsHexGradient)"
                      stroke="rgb(245, 158, 11)"
                      stroke-width="2"
                    />
                  </svg>
                  <!-- Points Number -->
                  <div class="relative z-10 text-center">
                    <div
                      class="
                        text-5xl font-bold text-warning-700
                        dark:text-warning-300
                      "
                    >
                      {{ summary.pointsBalance }}
                    </div>
                    <div
                      class="
                        mt-1 text-sm font-medium text-warning-600
                        dark:text-warning-400
                      "
                    >
                      {{ t('coins_label') }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- Points Value in EUR -->
              <div v-if="formattedEur" class="text-center">
                <p
                  class="
                    text-sm text-gray-600
                    dark:text-gray-300
                  "
                >
                  {{ t('points_value_label') }}
                </p>
                <p
                  class="
                    text-2xl font-bold text-warning-700
                    dark:text-warning-300
                  "
                >
                  {{ formattedEur }}
                </p>
              </div>
            </div>

            <USeparator />

            <!-- Points Info -->
            <div class="space-y-3">
              <div
                class="
                  flex items-start gap-3 rounded-lg bg-warning-50 p-3
                  dark:bg-warning-950
                "
              >
                <UIcon
                  name="i-heroicons-light-bulb" class="
                    mt-0.5 size-6 shrink-0 text-warning-600
                    dark:text-warning-400
                  "
                />
                <div
                  class="
                    text-sm text-gray-700
                    dark:text-gray-300
                  "
                >
                  <p class="mb-1 font-medium">
                    {{ t('points_info_title') }}
                  </p>
                  <p
                    class="
                      text-gray-600
                      dark:text-gray-300
                    "
                  >
                    {{ t('points_info_description') }}
                    <template v-if="redemptionRatio">
                      {{ t('points_info_ratio', { points: redemptionRatio }) }}
                    </template>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </UCard>

        <!-- RIGHT: LEVEL & XP CARD -->
        <UCard>
          <template #header>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <UIcon
                  name="i-heroicons-trophy" class="
                    size-6 text-primary-600
                    dark:text-primary-400
                  "
                />
                <h3 class="text-lg font-semibold">
                  {{ t('level_section_title') }}
                </h3>
              </div>
              <UTooltip :text="t('level_tooltip')">
                <UIcon
                  name="i-heroicons-information-circle" class="
                    size-6 cursor-help text-gray-400
                  "
                />
              </UTooltip>
            </div>
          </template>

          <div class="space-y-6">
            <!-- Level Display -->
            <div class="flex flex-col items-center justify-center py-6">
              <div class="mb-4 flex items-center justify-center gap-3">
                <UIcon
                  name="i-heroicons-star-solid" class="
                    size-8 text-primary-600
                    dark:text-primary-400
                  "
                />
                <span
                  class="
                    text-5xl font-bold text-primary-700
                    dark:text-primary-300
                  "
                >
                  {{ summary.level }}
                </span>
              </div>
              <p
                class="
                  mb-2 text-lg font-medium text-gray-700
                  dark:text-gray-300
                "
              >
                {{ t('level_display', { level: summary.level }) }}
              </p>
              <p
                class="
                  text-sm text-gray-600
                  dark:text-gray-300
                "
              >
                {{ t('total_xp_display', { xp: summary.totalXp.toLocaleString(locale) }) }}
              </p>

              <!-- Tier Badge -->
              <div class="mt-4">
                <UBadge
                  v-if="summary.tier"
                  :label="tierName || ''"
                  :color="tierColor"
                  size="lg"
                  class="px-4 py-2"
                />
                <UBadge
                  v-else
                  :label="t('no_tier_assigned')"
                  color="neutral"
                  size="lg"
                  class="px-4 py-2"
                />
              </div>
            </div>

            <USeparator />

            <!-- XP Progress Section -->
            <div class="space-y-3">
              <div class="flex items-center justify-between text-sm">
                <span
                  class="
                    font-medium text-gray-700
                    dark:text-gray-300
                  "
                >
                  {{ t('progress_to_next') }}
                </span>
                <span
                  class="
                    font-semibold text-primary-600
                    dark:text-primary-400
                  "
                >
                  <template v-if="summary.pointsToNextTier !== null">
                    {{ summary.pointsToNextTier.toLocaleString(locale) }} XP
                  </template>
                  <template v-else>
                    {{ t('max_level') }}
                  </template>
                </span>
              </div>
              <UProgress
                :model-value="xpProgressPercentage"
                color="secondary"
                size="xl"
                :animation="undefined"
                status
                :ui="{
                  status: 'font-bold text-accent',
                }"
              />
            </div>

            <!-- Next Tier Preview -->
            <div
              v-if="nextTier && nextTierName"
              class="
                flex items-start gap-3 rounded-lg bg-secondary-50 p-3
                dark:bg-secondary-950
              "
            >
              <UIcon
                name="i-heroicons-arrow-up-circle"
                class="
                  size-6 shrink-0 text-secondary-600
                  dark:text-secondary-400
                "
              />
              <div class="flex-1 text-sm">
                <p
                  class="
                    font-medium text-gray-700
                    dark:text-gray-300
                  "
                >
                  {{ t('next_tier_unlocks', { tier: nextTierName }) }}
                </p>
                <p
                  v-if="nextTierMultiplierBonus" class="
                    mt-1 text-gray-600
                    dark:text-gray-300
                  "
                >
                  {{ t('next_tier_multiplier', { bonus: nextTierMultiplierBonus }) }}
                </p>
              </div>
            </div>

            <!-- Tier Description -->
            <div
              v-if="tierDescription" class="
                rounded-lg bg-primary-50 p-3
                dark:bg-primary-950
              "
            >
              <div class="flex items-start gap-3">
                <UIcon
                  name="i-heroicons-sparkles" class="
                    mt-0.5 size-6 shrink-0 text-primary-600
                    dark:text-primary-400
                  "
                />
                <div class="text-sm">
                  <p
                    class="
                      mb-1 font-medium text-gray-700
                      dark:text-gray-300
                    "
                  >
                    {{ tierName }}
                  </p>
                  <p
                    class="
                      text-gray-600
                      dark:text-gray-300
                    "
                  >
                    {{ tierDescription }}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </UCard>
      </div>

      <!-- Quick Actions -->
      <div
        class="
          grid gap-4
          md:grid-cols-2
        "
      >
        <UCard
          class="
            cursor-pointer transition-shadow
            hover:shadow-lg
          " @click="navigateTo(localePath('products'))"
        >
          <div class="flex items-center gap-4">
            <div
              class="
                flex size-12 shrink-0 items-center justify-center rounded-full
                bg-primary-100
                dark:bg-primary-900
              "
            >
              <UIcon
                name="i-heroicons-shopping-bag" class="
                  size-6 text-primary-600
                  dark:text-primary-400
                "
              />
            </div>
            <div class="flex-1">
              <h4 class="mb-1 font-semibold">
                {{ t('earn_more_points') }}
              </h4>
              <p
                class="
                  text-sm text-gray-600
                  dark:text-gray-300
                "
              >
                {{ t('shop_to_earn') }}
              </p>
            </div>
            <UIcon name="i-heroicons-arrow-right" class="size-6 text-gray-400" />
          </div>
        </UCard>

        <UCard
          class="
            cursor-pointer transition-shadow
            hover:shadow-lg
          " @click="navigateTo(localePath('loyalty-program'))"
        >
          <div class="flex items-center gap-4">
            <div
              class="
                flex size-12 shrink-0 items-center justify-center rounded-full
                bg-success-100
                dark:bg-success-900
              "
            >
              <UIcon
                name="i-heroicons-information-circle" class="
                  size-6 text-success-600
                  dark:text-success-400
                "
              />
            </div>
            <div class="flex-1">
              <h4 class="mb-1 font-semibold">
                {{ t('learn_more') }}
              </h4>
              <p
                class="
                  text-sm text-gray-600
                  dark:text-gray-300
                "
              >
                {{ t('how_it_works') }}
              </p>
            </div>
            <UIcon name="i-heroicons-arrow-right" class="size-6 text-gray-400" />
          </div>
        </UCard>
      </div>
    </template>
  </div>
</template>

<i18n lang="yaml">
el:
  points_section_title: "Πόντοι"
  level_section_title: "Επίπεδο & Πρόοδος"
  points_tooltip: "Οι πόντοι μπορούν να εξαργυρωθούν για εκπτώσεις στις αγορές σας"
  level_tooltip: "Το επίπεδό σας αυξάνεται με XP από αγορές και δραστηριότητες"
  coins_label: "Πόντοι"
  points_value_label: "Αξία σε έκπτωση"
  points_info_title: "Τι είναι οι Πόντοι;"
  points_info_description: "Κερδίζετε πόντους με κάθε αγορά. Εξαργυρώστε τους για εκπτώσεις."
  points_info_ratio: "({points} πόντοι = 1€)"
  level_display: "Επίπεδο {level}"
  total_xp_display: "{xp} XP συνολικά"
  progress_to_next: "Πρόοδος προς το επόμενο επίπεδο"
  max_level: "Μέγιστο επίπεδο"
  no_tier_assigned: "Δεν έχει ανατεθεί βαθμίδα"
  error_loading: "Αποτυχία φόρτωσης δεδομένων"
  retry: "Δοκιμάστε ξανά"
  earn_more_points: "Κερδίστε περισσότερους πόντους"
  shop_to_earn: "Αγοράστε για να κερδίσετε πόντους και XP"
  learn_more: "Μάθετε περισσότερα"
  how_it_works: "Πώς λειτουργεί το πρόγραμμα επιβράβευσης"
  next_tier_unlocks: "Ξεκλειδώστε τη βαθμίδα {tier}"
  next_tier_multiplier: "Ξεκλειδώνεται πολλαπλασιαστής πόντων {bonus}"
en:
  points_section_title: "Points"
  level_section_title: "Level & Progress"
  points_tooltip: "Points can be redeemed for discounts on what you buy"
  level_tooltip: "Your level goes up with XP from orders and activity"
  coins_label: "Points"
  points_value_label: "Worth as a discount"
  points_info_title: "What are Points?"
  points_info_description: "You earn points on every order. Redeem them for discounts."
  points_info_ratio: "({points} points = 1€)"
  level_display: "Level {level}"
  total_xp_display: "{xp} XP in total"
  progress_to_next: "Progress to the next level"
  max_level: "Top level"
  no_tier_assigned: "No tier assigned"
  error_loading: "Could not load your data"
  retry: "Try again"
  earn_more_points: "Earn more points"
  shop_to_earn: "Shop to earn points and XP"
  learn_more: "Find out more"
  how_it_works: "How the rewards programme works"
  next_tier_unlocks: "Unlock the {tier} tier"
  next_tier_multiplier: "Unlocks a {bonus} points multiplier"
</i18n>
