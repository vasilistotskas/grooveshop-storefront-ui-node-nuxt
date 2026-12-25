<script setup lang="ts">
/**
 * Attribute Filter Component
 *
 * Displays product attributes grouped by type with multi-select checkboxes.
 * Shows facet counts and disables values with zero products.
 * Follows the same pattern as CategoryFilter.vue.
 *
 * `query` is the sidebar's filter search, already folded (`foldText`): an
 * attribute whose own name matches stays whole; any other keeps its
 * matching values (and the selected ones) or drops out.
 *
 * @component
 */

const props = defineProps<{
  query?: string
}>()

const { filters, updateFilters } = useProductFilters()
const { locale, t } = useStoreI18n('components/variants/webside/Products/Filters/AttributeFilter')

// Use shared attribute data from the centralized composable
const {
  allAttributes,
  attributesStatus,
  allAttributeValues,
  attributeValuesStatus,
  attributeValueFacets,
} = useProductSearchData(useListingScope())

// Selected attribute values from filters
const selectedAttributeValues = computed(() => filters.value.attributeValues)

// Group attributes by attribute type for accordion display
const attributeGroups = computed(() => {
  if (!allAttributes.value?.results || !allAttributeValues.value?.results) return []

  // Create a map of attribute values by attribute ID for quick lookup
  const valuesByAttributeId = new Map<number, typeof allAttributeValues.value.results>()
  allAttributeValues.value.results.forEach((value) => {
    if (!valuesByAttributeId.has(value.attribute)) {
      valuesByAttributeId.set(value.attribute, [])
    }
    valuesByAttributeId.get(value.attribute)!.push(value)
  })

  return allAttributes.value.results
    .map((attribute) => {
      // Extract attribute name
      const name = extractTranslated(attribute, 'name', locale.value)

      // Get values for this attribute
      const attributeValues = valuesByAttributeId.get(attribute.id) || []

      // Process and sort attribute values
      const values = attributeValues
        .filter(v => v.active) // Only show active values
        .map((value) => {
          const valueLabel = extractTranslated(value, 'value', locale.value)
          const count = attributeValueFacets.value[value.id] ?? 0
          const isSelected = selectedAttributeValues.value.includes(value.id.toString())

          return {
            id: value.id,
            label: valueLabel,
            count,
            isSelected,
            sortOrder: value.sortOrder ?? 0,
          }
        })
        .sort((a, b) => {
          // Sort by: selected first, then by product count, then by sort_order
          if (a.isSelected && !b.isSelected) return -1
          if (!a.isSelected && b.isSelected) return 1

          if (a.count !== b.count) return b.count - a.count

          return a.sortOrder - b.sortOrder
        })

      return {
        id: attribute.id,
        name,
        values,
      }
    })
    .filter(group => group.values.length > 0) // Only show groups with values
})

// The groups the filter search leaves
const shownGroups = computed(() => {
  const needle = props.query
  if (!needle) return attributeGroups.value
  return attributeGroups.value.flatMap((group) => {
    if (labelMatches(group.name ?? '', needle)) return [group]
    const values = group.values.filter(value => value.isSelected || labelMatches(value.label ?? '', needle))
    return values.some(value => labelMatches(value.label ?? '', needle)) ? [{ ...group, values }] : []
  })
})

// Folded or opened by hand; while the filter search is set every group it
// leaves is open, and folding is not remembered.
const foldedOpen = ref<string[]>([])
const openGroups = computed({
  get: () => props.query ? shownGroups.value.map(group => group.id.toString()) : foldedOpen.value,
  set: (open: string[]) => {
    if (!props.query) foldedOpen.value = open
  },
})

// Toggle attribute value selection
const toggleAttributeValue = async (valueId: string) => {
  const currentValues = [...selectedAttributeValues.value]
  const index = currentValues.indexOf(valueId)

  // If value is already selected, allow removal
  if (index > -1) {
    currentValues.splice(index, 1)
    await updateFilters({ attributeValues: currentValues })
    return
  }

  // If value has zero products, don't allow selection
  const count = attributeValueFacets.value[valueId] ?? 0
  if (count === 0) {
    return
  }

  // Add to selection
  currentValues.push(valueId)
  await updateFilters({ attributeValues: currentValues })
}

// Check if value is disabled (zero products and not selected)
const isValueDisabled = (valueId: string) => {
  return (attributeValueFacets.value[valueId] ?? 0) === 0
    && !selectedAttributeValues.value.includes(valueId)
}
</script>

<template>
  <div class="space-y-4">
    <!-- Loading state -->
    <template v-if="attributesStatus === 'pending' || attributeValuesStatus === 'pending'">
      <USkeleton v-for="i in 3" :key="i" class="h-12 rounded-lg" />
    </template>

    <!-- Attribute groups -->
    <template v-else-if="shownGroups.length > 0">
      <UAccordion
        v-model="openGroups"
        type="multiple"
        :items="shownGroups.map(g => ({
          label: g.name,
          value: g.id.toString(),
          slot: `attribute-${g.id}`,
        }))"
        :ui="{
          item: `
            border-b border-neutral-200
            last:border-b-0
            dark:border-neutral-700
          `,
          trigger: 'py-3 text-sm font-medium',
        }"
      >
        <template v-for="group in shownGroups" :key="group.id" #[`attribute-${group.id}`]>
          <UScrollArea class="max-h-48">
            <div class="space-y-1 pr-2 pb-2">
              <button
                v-for="value in group.values"
                :key="value.id"
                type="button"
                class="
                  flex w-full cursor-pointer items-center justify-between gap-3
                  rounded-lg px-3 py-2 text-left text-sm transition-colors
                  duration-150
                  focus:outline-none
                  focus-visible:ring-2 focus-visible:ring-primary-500
                "
                :class="{
                  'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300':
                    selectedAttributeValues.includes(value.id.toString()),
                  'hover:bg-neutral-100 dark:hover:bg-neutral-800':
                    !isValueDisabled(value.id.toString()),
                  'cursor-not-allowed opacity-40':
                    isValueDisabled(value.id.toString()),
                }"
                :disabled="isValueDisabled(value.id.toString())"
                :aria-pressed="selectedAttributeValues.includes(value.id.toString())"
                @click="toggleAttributeValue(value.id.toString())"
              >
                <span class="flex min-w-0 flex-1 items-center gap-2">
                  <span
                    class="
                      flex size-5 items-center justify-center rounded-[0.25rem]
                      border transition-colors duration-150
                    "
                    :class="{
                      'border-primary-500 bg-primary-500':
                        selectedAttributeValues.includes(value.id.toString()),
                      'border-neutral-300 dark:border-neutral-600':
                        !selectedAttributeValues.includes(value.id.toString()),
                    }"
                  >
                    <UIcon
                      v-if="selectedAttributeValues.includes(value.id.toString())"
                      name="i-heroicons-check"
                      class="size-3 text-(--ui-on-primary-500)"
                    />
                  </span>
                  <span class="truncate">{{ value.label }}</span>
                </span>
                <UBadge
                  :label="value.count.toString()"
                  color="neutral"
                  variant="soft"
                  :class="{ 'opacity-50': value.count === 0 }"
                />
                <!-- The button's name is its visible text (WCAG 2.5.3); the unit rides along, unseen. -->
                <span class="sr-only">{{ t('products') }}</span>
              </button>
            </div>
          </UScrollArea>
        </template>
      </UAccordion>
    </template>

    <!-- Empty state -->
    <template v-else>
      <div class="py-8 text-center">
        <UIcon
          name="i-heroicons-tag"
          class="
            mx-auto size-10 text-neutral-300
            dark:text-neutral-600
          "
        />
        <p
          class="
            mt-2 text-sm text-neutral-700
            dark:text-neutral-300
          "
        >
          {{ t('no_attributes') }}
        </p>
      </div>
    </template>
  </div>
</template>

<i18n lang="yaml">
el:
  products: προϊόντα
  no_attributes: Δεν υπάρχουν διαθέσιμα χαρακτηριστικά
en:
  products: products
  no_attributes: No attributes available
</i18n>
