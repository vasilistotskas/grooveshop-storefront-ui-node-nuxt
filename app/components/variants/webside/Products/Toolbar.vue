<script setup lang="ts">
/**
 * Products Toolbar Component
 *
 * Unified control bar for sorting, view options, and filter toggle.
 * Provides results count display, sort dropdown, items per page selector,
 * and filter toggle button for mobile devices.
 *
 * @component
 */

/**
 * Props interface for the Toolbar component
 */
interface ToolbarProps {
  /** Total number of products matching current filters */
  totalResults?: number
  /** Currently selected sort option */
  currentSort?: string
  /** Number of items displayed per page */
  itemsPerPage?: number
  /** Whether any filters are currently active */
  hasActiveFilters?: boolean
  /** Count of active filters */
  activeFilterCount?: number
}

/**
 * Emits interface for the Toolbar component
 */
interface ToolbarEmits {
  /** Emitted when sort option changes */
  (e: 'update:sort', value: string): void
  /** Emitted when items per page changes */
  (e: 'update:itemsPerPage', value: number): void
  /** Emitted when filter toggle button is clicked (mobile) */
  (e: 'toggle-filters'): void
}

// Define props with defaults
const props = withDefaults(defineProps<ToolbarProps>(), {
  totalResults: 0,
  currentSort: '',
  itemsPerPage: 12,
  hasActiveFilters: false,
  activeFilterCount: 0,
})

// Define emits
const emit = defineEmits<ToolbarEmits>()

// Get i18n instance for translations and number formatting
const { t, locale } = useStoreI18n('components/variants/webside/Products/Toolbar')

// Format the count with thousands separator
const formattedCount = computed(() => {
  return new Intl.NumberFormat(locale.value).format(props.totalResults)
})

// Sort options for the dropdown — values must match the Meilisearch search
// endpoint's allowlist (``_ALLOWED_PRODUCT_SORT_FIELDS`` in the Django
// ``search`` app): finalPrice, likesCount, viewCount, createdAt (each with an
// optional ``-`` prefix for descending). Unknown fields are silently dropped
// and the default order is returned, so these must stay camelCase to match the
// backend and ``ActiveFilters.getSortLabel``.
const sortOptions = [
  { label: t('sort.recommended'), value: 'recommended' },
  { label: t('sort.newest'), value: '-createdAt' },
  { label: t('sort.priceAsc'), value: 'effectivePrice' },
  { label: t('sort.priceDesc'), value: '-effectivePrice' },
  { label: t('sort.mostViewed'), value: '-viewCount' },
]

// Items per page options - using component i18n translations
const itemsPerPageOptions = [
  { label: t('itemsPerPage.twelve'), value: 12 },
  { label: t('itemsPerPage.twenty'), value: 20 },
  { label: t('itemsPerPage.twentyFour'), value: 24 },
  { label: t('itemsPerPage.fortyEight'), value: 48 },
]

// Handlers for user interactions
const handleSortChange = (value: any) => {
  if (value && typeof value === 'string') {
    // Convert 'recommended' back to empty string for the URL
    emit('update:sort', value === 'recommended' ? '' : value)
  }
}

const handleItemsPerPageChange = (value: unknown) => {
  // USelect hands back the selected value as a STRING through
  // `@update:model-value` (a number needs v-model's `number` modifier),
  // so a `typeof value === 'number'` guard rejected every pick and the
  // control did nothing — the default tree's Products/Toolbar.vue had
  // the same bug.
  const next = Number(value)
  if (Number.isFinite(next) && next > 0) emit('update:itemsPerPage', next)
}

const handleToggleFilters = () => {
  emit('toggle-filters')
}
</script>

<template>
  <div
    class="
      flex flex-col gap-4
      sm:flex-row sm:items-center sm:justify-between
    "
    role="toolbar"
    :aria-label="t('toolbar.aria.browsing_controls')"
  >
    <!-- Left section: Results count and filter toggle (mobile) -->
    <div class="flex items-center gap-3">
      <!-- Filter toggle button (mobile only) -->
      <UButton
        color="neutral"
        variant="outline"
        icon="i-heroicons-adjustments-horizontal"
        class="lg:hidden"
        @click="handleToggleFilters"
      >
        <span
          class="
            sr-only
            sm:not-sr-only
          "
        >{{ t('filters') }}</span>
        <UBadge
          v-if="hasActiveFilters"
          :label="activeFilterCount.toString()"
          color="primary"
          class="ml-2"
        />
        <span
          v-if="hasActiveFilters"
          class="sr-only"
        >{{ t('toolbar.aria.filters_active', activeFilterCount) }}</span>
      </UButton>

      <!-- Results count -->
      <div
        class="
          text-sm text-neutral-600
          dark:text-neutral-300
        "
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {{ t('resultsCount', { count: formattedCount }) }}
      </div>
    </div>

    <!-- Right section: Sort and items per page controls -->
    <div
      class="
        flex flex-col gap-3
        sm:flex-row sm:items-center
      "
    >
      <!-- Sort control -->
      <div class="flex items-center gap-2">
        <label
          for="sort-select"
          class="
            text-sm whitespace-nowrap text-gray-600
            dark:text-gray-200
          "
        >
          {{ t('sortBy') }}:
        </label>
        <USelect
          id="sort-select"
          :model-value="currentSort || 'recommended'"
          :items="sortOptions"
          class="min-w-[180px]"
          :aria-label="t('toolbar.aria.sort_products')"
          @update:model-value="handleSortChange"
        />
      </div>

      <!-- Items per page control -->
      <div class="flex items-center gap-2">
        <label
          for="items-per-page-select"
          class="
            text-sm whitespace-nowrap text-gray-600
            dark:text-gray-200
          "
        >
          {{ t('show') }}:
        </label>
        <USelect
          id="items-per-page-select"
          :model-value="itemsPerPage"
          :items="itemsPerPageOptions"
          class="min-w-[140px]"
          :aria-label="t('toolbar.aria.items_per_page')"
          @update:model-value="handleItemsPerPageChange"
        />
      </div>
    </div>
  </div>
</template>

<i18n lang="yaml">
el:
  resultsCount: '{count} προϊόντα'
  sortBy: 'Ταξινόμηση'
  show: 'Εμφάνιση'
  filters: 'Φίλτρα'
  toolbar:
    aria:
      browsing_controls: 'Έλεγχοι περιήγησης προϊόντων'
      # Heard after the word and the number the button shows, which are its name (WCAG 2.5.3).
      filters_active: 'ενεργό | ενεργά'
      sort_products: 'Ταξινόμηση προϊόντων'
      items_per_page: 'Εμφάνιση: στοιχεία ανά σελίδα'
  sort:
    recommended: 'Προτεινόμενα'
    newest: 'Νεότερα'
    priceAsc: 'Τιμή (Χαμηλή σε Υψηλή)'
    priceDesc: 'Τιμή (Υψηλή σε Χαμηλή)'
    popularity: 'Δημοφιλή'
    mostViewed: 'Περισσότερες Προβολές'
  itemsPerPage:
    twelve: '12 ανά σελίδα'
    twenty: '20 ανά σελίδα'
    twentyFour: '24 ανά σελίδα'
    fortyEight: '48 ανά σελίδα'
en:
  resultsCount: '{count} products'
  sortBy: 'Sort'
  show: 'Show'
  filters: 'Filters'
  toolbar:
    aria:
      browsing_controls: 'Product browsing controls'
      filters_active: active
      sort_products: 'Sort products'
      items_per_page: 'Show: items per page'
  sort:
    recommended: 'Recommended'
    newest: 'Newest'
    priceAsc: 'Price (low to high)'
    priceDesc: 'Price (high to low)'
    popularity: 'Popular'
    mostViewed: 'Most viewed'
  itemsPerPage:
    twelve: '12 per page'
    twenty: '20 per page'
    twentyFour: '24 per page'
    fortyEight: '48 per page'
</i18n>
