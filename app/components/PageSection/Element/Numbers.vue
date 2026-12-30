<script lang="ts" setup>
/** The numbers of a chart as a table, for who cannot see it or wants them exact. On the editor's preview it is open, and its names pick what they stand for. */
defineProps<{
  series: readonly UiPart[]
  points: readonly UiPart[]
  label: string
  /** The chart itself: what the table is called is the chart's title, when it has one. */
  chart: UiPart
}>()

const { t, locale } = useI18n({ useScope: 'global' })
const mark = useBuilderMark()
const onCanvas = useBuilderSurface() === 'canvas'
const written = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 20 }))
const numberOf = (point: UiPart, { place }: UiPart) => {
  const value = (point.values as Record<string, number | undefined> | undefined)?.[`v${(place as number) + 1}`]
  return value === undefined ? '–' : written.value.format(value)
}
</script>

<template>
  <details
    :open="onCanvas"
    class="w-full text-sm text-toned"
  >
    <summary
      class="
        w-fit cursor-pointer rounded-sm outline-primary/25
        focus-visible:outline-3
      "
    >
      {{ t('elements.numbers') }}
    </summary>
    <PageSectionElementScroll :label="label">
      <table class="mt-3 w-full border-collapse text-start">
        <caption
          v-bind="chart.ariaLabel ? mark.textOf(chart, '/ariaLabel') : undefined"
          class="sr-only"
        >
          {{ label }}
        </caption>
        <thead>
          <tr class="border-b border-accented">
            <td />
            <th
              v-for="one in series"
              :key="one.nodeId"
              v-bind="mark(one)"
              :data-builder-text="mark.text('/label')"
              scope="col"
              class="min-w-24 px-3 py-2 text-end font-semibold text-highlighted"
            >
              {{ one.label || t('builder_canvas.unnamed') }}
            </th>
          </tr>
        </thead>
        <tbody class="divide-y divide-default">
          <tr
            v-for="point in points"
            :key="point.nodeId"
            v-bind="mark(point)"
          >
            <th
              scope="row"
              :data-builder-text="mark.text('/label')"
              class="min-w-24 py-2 pe-3 text-start font-medium"
            >
              {{ point.label || t('builder_canvas.unnamed') }}
            </th>
            <td
              v-for="one in series"
              :key="one.nodeId"
              class="px-3 py-2 text-end tabular-nums"
            >
              {{ numberOf(point, one) }}
            </td>
          </tr>
        </tbody>
      </table>
    </PageSectionElementScroll>
  </details>
</template>
