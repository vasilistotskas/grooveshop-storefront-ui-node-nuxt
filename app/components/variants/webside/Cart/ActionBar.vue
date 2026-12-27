<script lang="ts" setup>
/**
 * Webside's phone checkout bar on the cart page: the total and the
 * checkout button, docked edge to edge like its tab bar and its sticky
 * add-to-cart bar (`--dock-*` in app/assets/css/main.css), so checking out
 * never waits on a scroll past the lines. From `lg` up the summary card's
 * own button does the job and the bar is gone, and so is its room in the
 * dock (`data-dock-until-lg`).
 */
defineProps<{
  total: number
  /** A line the checkout would refuse keeps the shopper from it until fixed (`cartStore.hasProblems`). */
  blocked: boolean
}>()

const { t, n } = useStoreI18n('components/variants/webside/Cart/ActionBar')
const localePath = useLocalePath()
</script>

<template>
  <div
    data-dock="bar"
    data-dock-flush
    data-dock-until-lg
    class="
      fixed inset-x-0 bottom-(--dock-floor) z-40 flex
      h-[calc(var(--dock-bar-height)+var(--dock-floor-pad))] items-center
      border-t border-gray-200 bg-white/95 px-4 pb-(--dock-floor-pad) shadow-lg
      backdrop-blur-sm
      lg:hidden
      dark:border-gray-700 dark:bg-gray-900/95
    "
  >
    <div
      class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4"
    >
      <!-- The total keeps its room: the button's words give way, on two lines. -->
      <div class="flex shrink-0 flex-col">
        <span class="text-xs text-toned">{{ t('total') }}</span>
        <span
          class="
            text-lg font-bold text-primary-600 tabular-nums
            dark:text-primary-400
          "
        >
          {{ n(total, 'currency') }}
        </span>
      </div>
      <UButton
        :to="localePath('checkout')"
        :disabled="blocked"
        :color="blocked ? 'warning' : 'secondary'"
        :icon="blocked ? undefined : 'i-lucide-lock'"
        size="xl"
        :class="blocked ? 'min-w-0 text-center text-sm/tight text-balance' : `
          shrink-0
        `"
      >
        {{ blocked ? t('fix') : t('checkout') }}
      </UButton>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  total: Σύνολο
  checkout: Ολοκλήρωση
  fix: Διόρθωσε τα προβλήματα
en:
  total: Total
  checkout: Checkout
  fix: Fix the problems
</i18n>
