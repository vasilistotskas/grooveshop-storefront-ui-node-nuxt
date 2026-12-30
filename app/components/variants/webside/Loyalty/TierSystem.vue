<script lang="ts" setup>
const { t, locale } = useStoreI18n('components/variants/webside/Loyalty/TierSystem')
const loyalty = useLoyalty()

const open = ref(false)

const titleButton = useTemplateRef<HTMLButtonElement>('titleButton')
/** The title opens the slideover through `open`: it has no trigger of its own to give the focus back to. */
function focusTitle(event: Event) {
  event.preventDefault()
  titleButton.value?.focus()
}

const { data: summary, status: summaryStatus } = loyalty.fetchSummary()
const { data: tiers, status: tiersStatus } = loyalty.fetchTiers()
const settings = useLoyaltySettings()

const loading = computed(() =>
  summaryStatus.value === 'pending'
  || tiersStatus.value === 'pending',
)

// Unknown settings are an error: the tiers' XP ranges cannot be drawn
// without the store's XP per level, and none is guessed.
const error = computed(() =>
  summaryStatus.value === 'error'
  || tiersStatus.value === 'error'
  || settings.value === null,
)

const xpPerLevel = computed(() => settings.value?.xpPerLevel ?? null)
const xpPerLevelText = computed(() => xpPerLevel.value?.toLocaleString(locale.value) ?? '')
const xpPerFiveLevelsText = computed(() => xpPerLevel.value === null ? '' : (xpPerLevel.value * 5).toLocaleString(locale.value))

const tiersWithXpRange = computed(() => {
  const perLevel = xpPerLevel.value
  if (!tiers.value || perLevel === null) return []
  return tiers.value.map((lt: LoyaltyTier, index: number) => {
    const nextTier = tiers.value?.[index + 1]
    const minXp = (lt.requiredLevel - 1) * perLevel
    const maxXp = nextTier ? (nextTier.requiredLevel - 1) * perLevel - 1 : null
    return { ...lt, minXp, maxXp, minLevel: lt.requiredLevel, maxLevel: nextTier ? nextTier.requiredLevel - 1 : null }
  })
})

const getTierName = (lt: LoyaltyTier) => extractTranslated(lt, 'name', locale.value) || 'Unknown'
const getTierDescription = (lt: LoyaltyTier) => extractTranslated(lt, 'description', locale.value) || ''
const isCurrentTier = (lt: LoyaltyTier) => summary.value?.tier?.id === lt.id
const isTierUnlocked = (lt: LoyaltyTier) => summary.value ? summary.value.level >= lt.requiredLevel : false

const hasTierImage = (lt: LoyaltyTier) => !!(lt.mainImagePath || lt.icon)

const getTierImageUrl = (lt: LoyaltyTier) => {
  return lt.mainImagePath || ''
}

// A tier's multiplier benefit, as "+50%": only while the store has tier
// multipliers on, and only for a tier that adds one (above 1x).
const getMultiplierBonus = (multiplier: string | number) => {
  if (!settings.value?.tierMultiplierEnabled) return null
  const mult = typeof multiplier === 'string' ? Number.parseFloat(multiplier) : multiplier
  const bonus = (mult - 1) * 100
  return bonus > 0 ? `+${bonus.toFixed(0)}%` : null
}

const currentTierIndex = computed(() => {
  if (!summary.value?.tier || !tiers.value) return 0
  return tiers.value.findIndex((t: LoyaltyTier) => t.id === summary.value?.tier?.id)
})

const currentTierName = computed(() => {
  if (!summary.value?.tier) return t('no_tier')
  return getTierName(summary.value.tier)
})

const tierStepperItems = computed(() => {
  if (!tiersWithXpRange.value) return []
  return tiersWithXpRange.value.map((lt: any) => ({
    value: lt.id.toString(),
    title: getTierName(lt),
    description: `${t('level_value', { level: lt.requiredLevel })}+`,
    icon: undefined,
    tier: lt,
  }))
})

const tierAccordionItems = computed(() => {
  if (!tiersWithXpRange.value) return []
  return tiersWithXpRange.value.map((lt: any) => ({
    value: lt.id.toString(),
    label: getTierName(lt),
    icon: undefined,
    defaultOpen: isCurrentTier(lt),
    tier: lt,
  }))
})

const ready = computed(() => !loading.value && !error.value && tiers.value && tiersWithXpRange.value.length > 0)
</script>

<template>
  <div>
    <!-- Loading State -->
    <USkeleton v-if="loading && !tiers" class="h-24 rounded-xl" />

    <template v-else-if="ready">
      <!-- `tap-press`: the whole card dips while its title is pressed. -->
      <UCard
        class="
          tap-press group relative isolate cursor-pointer transition-all
          duration-200
          hover:-translate-y-0.5 hover:shadow-lg
        "
        :ui="{
          body: 'sm:p-5',
        }"
        variant="subtle"
      >
        <div class="flex items-center gap-4">
          <div
            class="
              flex size-12 shrink-0 items-center justify-center rounded-xl
              bg-linear-to-br from-secondary-100 to-secondary-200
              transition-transform duration-200
              group-hover:scale-105
              dark:from-secondary-900 dark:to-secondary-800
            "
          >
            <UIcon
              name="i-heroicons-map"
              class="
                size-6 text-secondary-700
                dark:text-secondary-300
              "
            />
          </div>
          <div class="flex-1">
            <h3
              class="
                font-semibold text-primary-950
                dark:text-primary-50
              "
            >
              <!--
                The card's one action, laid over all of it (as `PageSection/CardTitle`'s link is).
                It must not dip or darken itself while pressed (`main.css` does that to every
                button): either makes it the box of its own overlay, and the release lands beside it.
              -->
              <button
                ref="titleButton"
                type="button"
                aria-haspopup="dialog"
                class="
                  cursor-pointer text-left
                  after:absolute after:inset-0 after:z-1 after:rounded-lg
                  after:outline-primary
                  focus-visible:outline-none
                  focus-visible:after:outline-3
                  focus-visible:after:-outline-offset-4
                  active:transform-none! active:filter-none!
                "
                @click="() => { open = true }"
              >
                {{ t('tier_journey') }}
              </button>
            </h3>
            <p
              class="
                mt-0.5 text-sm text-neutral-600
                dark:text-neutral-300
              "
            >
              {{ t('current_tier_label', { tier: currentTierName }) }} &middot; {{ t('view_all_tiers', { count: tiersWithXpRange.length }) }}
            </p>
          </div>
          <UIcon
            name="i-heroicons-chevron-right"
            class="
              size-5 text-neutral-400 transition-transform duration-200
              group-hover:translate-x-1
            "
          />
        </div>
      </UCard>

      <USlideover
        v-model:open="open"
        :title="t('tier_journey')"
        :description="t('slideover_description')"
        side="right"
        :ui="{
          content: 'max-w-lg',
          body: 'space-y-6',
        }"
        :content="{ onCloseAutoFocus: focusTitle }"
      >
        <template #body>
          <!-- Tier Progression Stepper -->
          <div class="space-y-3">
            <div class="flex items-center gap-2">
              <UIcon
                name="i-heroicons-map" class="
                  size-5 text-primary-600
                  dark:text-primary-400
                "
              />
              <h4
                class="
                  font-semibold text-primary-950
                  dark:text-primary-50
                "
              >
                {{ t('tier_progression') }}
              </h4>
            </div>

            <!-- Where the shopper stands, which a press does not change: the tiers' details are the list under it. -->
            <Steps
              v-if="tierStepperItems.length > 0"
              :items="tierStepperItems"
              :model-value="currentTierIndex"
              disabled
              orientation="vertical"
              color="secondary"
              size="lg"
              class="w-full"
            />
          </div>

          <USeparator />

          <!-- Tier Details Accordion -->
          <div class="space-y-3">
            <div class="flex items-center gap-2">
              <UIcon
                name="i-heroicons-information-circle" class="
                  size-5 text-secondary-600
                  dark:text-secondary-400
                "
              />
              <h4
                class="
                  font-semibold text-primary-950
                  dark:text-primary-50
                "
              >
                {{ t('tier_details') }}
              </h4>
            </div>

            <UAccordion
              v-if="tierAccordionItems.length > 0"
              :items="tierAccordionItems"
              :default-value="summary?.tier?.id.toString()"
              type="single"
              :collapsible="true"
            >
              <template #default="{ item }">
                <div class="flex items-center gap-3">
                  <ImgWithFallback
                    v-if="hasTierImage(item.tier)"
                    :src="getTierImageUrl(item.tier)"
                    :alt="item.label"
                    :width="24"
                    :height="24"
                    fit="contain"
                    :background="'transparent'"
                    class="size-6 shrink-0 object-contain"
                  />
                  <span class="font-medium">{{ item.label }}</span>
                  <UBadge
                    v-if="isCurrentTier(item.tier)"
                    :label="t('current')"
                    color="secondary"
                    size="sm"
                    variant="soft"
                  />
                  <UBadge
                    v-else-if="isTierUnlocked(item.tier)"
                    :label="t('unlocked')"
                    color="success"
                    size="sm"
                    variant="soft"
                  />
                  <UBadge
                    v-else
                    :label="t('locked')"
                    color="neutral"
                    size="sm"
                    variant="soft"
                  />
                </div>
              </template>

              <template #content="{ item }">
                <div class="space-y-4 py-2">
                  <p
                    class="
                      text-sm text-neutral-700
                      dark:text-neutral-300
                    "
                  >
                    {{ getTierDescription(item.tier) }}
                  </p>

                  <!-- Requirements -->
                  <div
                    class="
                      rounded-lg bg-neutral-50 p-4
                      dark:bg-neutral-900
                    "
                  >
                    <h5
                      class="
                        mb-3 flex items-center gap-2 text-sm font-semibold
                        text-primary-950
                        dark:text-primary-50
                      "
                    >
                      <UIcon name="i-heroicons-key" class="size-4" />
                      {{ t('requirements') }}
                    </h5>
                    <div class="space-y-2 text-sm">
                      <div class="flex items-center justify-between">
                        <span
                          class="
                            text-neutral-600
                            dark:text-neutral-300
                          "
                        >{{ t('required_level') }}</span>
                        <span class="font-semibold">{{ t('level_value', { level: item.tier.requiredLevel }) }}</span>
                      </div>
                      <div class="flex items-center justify-between">
                        <span
                          class="
                            text-neutral-600
                            dark:text-neutral-300
                          "
                        >{{ t('min_xp') }}</span>
                        <span class="font-semibold">{{ item.tier.minXp.toLocaleString(locale) }} XP</span>
                      </div>
                      <div
                        v-if="item.tier.maxXp !== null" class="
                          flex items-center justify-between
                        "
                      >
                        <span
                          class="
                            text-neutral-600
                            dark:text-neutral-300
                          "
                        >{{ t('max_xp') }}</span>
                        <span class="font-semibold">{{ item.tier.maxXp.toLocaleString(locale) }} XP</span>
                      </div>
                    </div>
                  </div>

                  <!-- Benefits: the tier's multiplier, while the store runs them. -->
                  <div
                    v-if="getMultiplierBonus(item.tier.pointsMultiplier)"
                    class="
                      rounded-lg bg-success-50 p-4
                      dark:bg-success-950
                    "
                  >
                    <h5
                      class="
                        mb-3 flex items-center gap-2 text-sm font-semibold
                        text-primary-950
                        dark:text-primary-50
                      "
                    >
                      <UIcon name="i-heroicons-gift" class="size-4" />
                      {{ t('benefits') }}
                    </h5>
                    <div class="space-y-2">
                      <div class="flex items-start gap-2 text-sm">
                        <UIcon
                          name="i-heroicons-check-circle" class="
                            mt-0.5 size-4 shrink-0 text-success-600
                            dark:text-success-400
                          "
                        />
                        <span
                          class="
                            text-neutral-700
                            dark:text-neutral-300
                          "
                        >
                          {{ t('points_multiplier', { bonus: getMultiplierBonus(item.tier.pointsMultiplier) }) }}
                        </span>
                      </div>
                      <div class="flex items-start gap-2 text-sm">
                        <UIcon
                          name="i-heroicons-check-circle" class="
                            mt-0.5 size-4 shrink-0 text-success-600
                            dark:text-success-400
                          "
                        />
                        <span
                          class="
                            text-neutral-700
                            dark:text-neutral-300
                          "
                        >
                          {{ t('faster_earning') }}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </template>
            </UAccordion>
          </div>

          <USeparator />

          <!-- How It Works -->
          <div class="space-y-3">
            <div class="flex items-center gap-2">
              <UIcon
                name="i-heroicons-question-mark-circle" class="
                  size-5 text-info-600
                  dark:text-info-400
                "
              />
              <h4
                class="
                  font-semibold text-primary-950
                  dark:text-primary-50
                "
              >
                {{ t('how_it_works_title') }}
              </h4>
            </div>

            <ul
              class="
                space-y-2 text-sm text-neutral-700
                dark:text-neutral-300
              "
            >
              <li class="flex items-start gap-2">
                <UIcon
                  name="i-heroicons-check" class="
                    mt-0.5 size-4 shrink-0 text-primary-600
                    dark:text-primary-400
                  "
                />
                <span>{{ t('how_it_works_1', { xp: xpPerLevelText }) }}</span>
              </li>
              <li class="flex items-start gap-2">
                <UIcon
                  name="i-heroicons-check" class="
                    mt-0.5 size-4 shrink-0 text-primary-600
                    dark:text-primary-400
                  "
                />
                <span>{{ t('how_it_works_2') }}</span>
              </li>
              <li class="flex items-start gap-2">
                <UIcon
                  name="i-heroicons-check" class="
                    mt-0.5 size-4 shrink-0 text-primary-600
                    dark:text-primary-400
                  "
                />
                <span>{{ t('how_it_works_3') }}</span>
              </li>
            </ul>

            <!-- Level Formula -->
            <div
              class="
                rounded-lg bg-secondary-50 p-4
                dark:bg-secondary-950
              "
            >
              <p
                class="
                  mb-2 text-sm font-medium text-primary-950
                  dark:text-primary-50
                "
              >
                {{ t('formula') }}:
              </p>
              <code
                class="
                  block rounded-[0.25rem] bg-neutral-900 p-2 text-xs
                  text-neutral-100
                  dark:bg-neutral-800
                "
              >
                Level = 1 + (Total XP / {{ xpPerLevelText }})
              </code>
              <div
                class="
                  mt-3 space-y-1 text-xs text-neutral-600
                  dark:text-neutral-300
                "
              >
                <div>0 XP = {{ t('level_value', { level: 1 }) }}</div>
                <div>{{ xpPerLevelText }} XP = {{ t('level_value', { level: 2 }) }}</div>
                <div>{{ xpPerFiveLevelsText }} XP = {{ t('level_value', { level: 6 }) }}</div>
              </div>
            </div>
          </div>
        </template>
      </USlideover>
    </template>
  </div>
</template>

<i18n lang="yaml">
el:
  no_tier: "Καμία βαθμίδα"
  tier_journey: "Βαθμίδες & Πρόοδος"
  slideover_description: "Δείτε όλες τις βαθμίδες, τις απαιτήσεις και τα οφέλη"
  current_tier_label: "Βαθμίδα: {tier}"
  view_all_tiers: "Δείτε {count} βαθμίδες"
  tier_progression: "Πρόοδος Βαθμίδων"
  tier_details: "Λεπτομέρειες Βαθμίδων"
  current: "ΤΡΕΧΟΥΣΑ"
  unlocked: "ΞΕΚΛΕΙΔΩΜΕΝΗ"
  locked: "ΚΛΕΙΔΩΜΕΝΗ"
  requirements: "Απαιτήσεις"
  required_level: "Απαιτούμενο Επίπεδο"
  level_value: "Επίπεδο {level}"
  min_xp: "Ελάχιστο XP"
  max_xp: "Μέγιστο XP"
  benefits: "Οφέλη"
  points_multiplier: "Πολλαπλασιαστής πόντων {bonus}"
  faster_earning: "Ταχύτερη συλλογή πόντων"
  how_it_works_title: "Πώς Λειτουργεί"
  how_it_works_1: "Κερδίζετε XP με κάθε αγορά ({xp} XP = 1 επίπεδο)"
  how_it_works_2: "Το επίπεδό σας αυξάνεται αυτόματα με το XP"
  how_it_works_3: "Ξεκλειδώνετε νέες βαθμίδες με υψηλότερα επίπεδα"
  formula: "Τύπος"
en:
  no_tier: "No tier"
  tier_journey: "Tiers & Progress"
  slideover_description: "See every tier, what it takes and what it gives"
  current_tier_label: "Tier: {tier}"
  view_all_tiers: "See {count} tiers"
  tier_progression: "Tier Progression"
  tier_details: "Tier Details"
  current: "CURRENT"
  unlocked: "UNLOCKED"
  locked: "LOCKED"
  requirements: "Requirements"
  required_level: "Level Required"
  level_value: "Level {level}"
  min_xp: "Minimum XP"
  max_xp: "Maximum XP"
  benefits: "Benefits"
  points_multiplier: "{bonus} points multiplier"
  faster_earning: "Earn points faster"
  how_it_works_title: "How It Works"
  how_it_works_1: "You earn XP on every order ({xp} XP = 1 level)"
  how_it_works_2: "Your level goes up automatically as you earn XP"
  how_it_works_3: "Higher levels unlock new tiers"
  formula: "Formula"
</i18n>
