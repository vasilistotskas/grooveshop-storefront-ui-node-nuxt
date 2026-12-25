<script lang="ts" setup>
const { t, locale } = useStoreI18n('components/variants/webside/AccountArea/Loyalty/ProgressHero')
const loyalty = useLoyalty()

const { data: summary, status: summaryStatus } = loyalty.fetchSummary()
const { data: tiers, status: tiersStatus } = loyalty.fetchTiers()
const settings = useLoyaltySettings()

const loading = computed(() =>
  summaryStatus.value === 'pending'
  || tiersStatus.value === 'pending',
)

// Unknown settings are an error: the tier progress cannot be drawn
// without the store's XP per level, and none is guessed.
const error = computed(() =>
  summaryStatus.value === 'error'
  || tiersStatus.value === 'error'
  || settings.value === null,
)

const xpPerLevel = computed(() => settings.value?.xpPerLevel ?? null)

const currentTierIndex = computed(() => {
  if (!summary.value?.tier || !tiers.value) return 0
  return tiers.value.findIndex((t: LoyaltyTier) => t.id === summary.value?.tier?.id)
})

const currentTierName = computed(() => {
  if (!summary.value?.tier) return t('no_tier')
  return extractTranslated(summary.value.tier, 'name', locale.value) || t('no_tier')
})

const xpProgress = computed(() => {
  const perLevel = xpPerLevel.value
  if (!summary.value || !tiers.value || currentTierIndex.value === -1 || perLevel === null) return 0
  const currentTier = tiers.value[currentTierIndex.value]
  const nextTier = tiers.value[currentTierIndex.value + 1]
  if (!currentTier || !nextTier) return 100
  const currentTierMinXp = (currentTier.requiredLevel - 1) * perLevel
  const nextTierMinXp = (nextTier.requiredLevel - 1) * perLevel
  const xpInCurrentTier = summary.value.totalXp - currentTierMinXp
  const xpNeededForNextTier = nextTierMinXp - currentTierMinXp
  return Math.min(100, Math.max(0, (xpInCurrentTier / xpNeededForNextTier) * 100))
})

const nextTierXp = computed(() => {
  const perLevel = xpPerLevel.value
  if (!tiers.value || currentTierIndex.value === -1 || perLevel === null) return 0
  const nextTier = tiers.value[currentTierIndex.value + 1]
  if (!nextTier) return summary.value?.totalXp || 0
  return (nextTier.requiredLevel - 1) * perLevel
})

/**
 * Ready means the fields the template DEREFERENCES are there, not
 * merely that an object arrived.
 *
 * The template asserts with `!` — `summary!.totalXp.toLocaleString()` —
 * so a successful-but-empty response (an absent-state envelope, a
 * partial payload, a mocked `{}`) satisfied the old check and then
 * threw `Cannot read properties of undefined (reading
 * 'toLocaleString')` inside the render, which surfaces as an unhandled
 * rejection and takes the band down rather than showing the skeleton.
 */
const ready = computed(() =>
  !loading.value
  && !error.value
  && typeof summary.value?.totalXp === 'number'
  && typeof summary.value?.level === 'number'
  && typeof summary.value?.pointsBalance === 'number',
)
</script>

<template>
  <div v-if="loading && !summary">
    <USkeleton class="h-48 rounded-xl" />
  </div>

  <UCard
    v-else-if="ready"
    class="overflow-hidden"
    :ui="{
      root: `
        bg-linear-to-br from-primary-50 via-secondary-50 to-primary-50
        dark:from-primary-950/40 dark:via-secondary-950/30
        dark:to-primary-950/40
      `,
      body: 'sm:p-6',
    }"
    variant="subtle"
  >
    <div
      class="
        flex flex-col items-center gap-5
        sm:flex-row sm:items-start sm:gap-6
      "
    >
      <!-- Tier Icon -->
      <div class="relative shrink-0">
        <div
          class="
            flex size-20 items-center justify-center rounded-2xl bg-linear-to-br
            from-primary-500 to-secondary-500 shadow-lg
            sm:size-24
          "
        >
          <ImgWithFallback
            :src="summary?.tier?.mainImagePath"
            :alt="currentTierName"
            :width="48"
            :height="48"
            fit="contain"
            :background="'transparent'"
            class="
              size-10 object-contain
              sm:size-12
            "
          />
        </div>
        <UBadge
          :label="String(summary!.level)"
          color="primary"
          size="lg"
          class="
            absolute -right-1.5 -bottom-1.5 font-bold ring-2 ring-white
            dark:ring-neutral-900
          "
        />
      </div>

      <!-- Info -->
      <div
        class="
          flex-1 text-center
          sm:text-left
        "
      >
        <h3
          class="
            text-xl font-bold text-primary-950
            sm:text-2xl
            dark:text-primary-50
          "
        >
          {{ currentTierName }}
        </h3>
        <p
          class="
            mt-0.5 text-sm text-neutral-600
            dark:text-neutral-300
          "
        >
          {{ t('level_display', { level: summary!.level }) }} &middot; {{ summary!.totalXp.toLocaleString(locale) }} XP
        </p>

        <!-- XP Progress -->
        <div class="mt-4 space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <span
              class="
                font-medium text-neutral-600
                dark:text-neutral-300
              "
            >
              {{ t('xp_progress') }}
            </span>
            <span
              class="
                text-lg font-bold text-primary-900
                dark:text-primary-100
              "
            >
              {{ summary!.totalXp.toLocaleString(locale) }} / {{ nextTierXp.toLocaleString(locale) }} XP
            </span>
          </div>
          <UProgress
            :model-value="xpProgress"
            :max="100"
            size="lg"
            color="secondary"
          />
          <p
            v-if="summary!.pointsToNextTier !== null"
            class="
              text-xs text-neutral-700
              dark:text-neutral-300
            "
          >
            {{ t('xp_to_next_tier', { xp: summary!.pointsToNextTier!.toLocaleString(locale) }) }}
          </p>
          <p
            v-else
            class="
              text-xs font-medium text-success-600
              dark:text-success-400
            "
          >
            {{ t('max_tier_reached') }}
          </p>
        </div>

        <!-- Quick Stats -->
        <div
          class="
            mt-4 flex justify-center gap-4
            sm:justify-start
          "
        >
          <div
            class="
              flex items-center gap-2 rounded-lg bg-white/60 px-3 py-1.5
              dark:bg-neutral-900/40
            "
          >
            <UIcon
              name="i-heroicons-star" class="
                size-5 text-primary-900
                dark:text-primary-100
              "
            />
            <span
              class="
                text-sm font-semibold text-primary-950
                dark:text-primary-50
              "
            >
              {{ summary!.level }}
            </span>
            <span
              class="
                text-xs text-neutral-900
                dark:text-neutral-100
              "
            >{{ t('level') }}</span>
          </div>
          <div
            class="
              flex items-center gap-2 rounded-lg bg-white/60 px-3 py-1.5
              dark:bg-neutral-900/40
            "
          >
            <UIcon
              name="i-heroicons-currency-dollar" class="size-5 text-warning-500"
            />
            <span
              class="
                text-sm font-semibold text-primary-950
                dark:text-primary-50
              "
            >
              {{ summary!.pointsBalance.toLocaleString(locale) }}
            </span>
            <span
              class="
                text-xs text-neutral-900
                dark:text-neutral-100
              "
            >{{ t('points') }}</span>
          </div>
        </div>
      </div>
    </div>
  </UCard>
</template>

<i18n lang="yaml">
el:
  no_tier: "Καμία βαθμίδα"
  level_display: "Επίπεδο {level}"
  xp_progress: "Πρόοδος XP"
  xp_to_next_tier: "{xp} XP μέχρι την επόμενη βαθμίδα"
  max_tier_reached: "Μέγιστη βαθμίδα!"
  level: "Επίπεδο"
  points: "Πόντοι"
en:
  no_tier: "No tier"
  level_display: "Level {level}"
  xp_progress: "XP progress"
  xp_to_next_tier: "{xp} XP to the next tier"
  max_tier_reached: "Top tier reached"
  level: "Level"
  points: "Points"
</i18n>
