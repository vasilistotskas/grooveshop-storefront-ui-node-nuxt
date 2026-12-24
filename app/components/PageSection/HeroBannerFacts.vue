<script lang="ts" setup>
/**
 * What stands under the copy of a hero in one of its layouts
 * (`PageSection/HeroBannerLayout`): the row of figures under a dashed rule, the
 * label over its figure, then the buttons, the first with an arrow while the
 * merchant chooses neither its colour nor its style.
 */
defineProps<{
  stats?: Array<{ value: string, label: string, nodeId?: string }>
  primary?: ButtonElement
  secondary?: ButtonElement
}>()

const mark = useBuilderMark()
</script>

<template>
  <dl
    v-if="stats?.length"
    class="
      grid w-full grid-cols-[repeat(auto-fit,minmax(min(140px,100%),1fr))]
      gap-x-6 gap-y-4 border-t-[1.5px] border-dashed border-current pt-4.5
    "
  >
    <div
      v-for="(stat, index) in stats"
      :key="index"
      v-bind="mark(stat)"
      class="flex flex-col gap-1"
    >
      <dt class="text-[13px] font-bold tracking-[0.12em] uppercase">
        {{ stat.label }}
      </dt>
      <dd class="font-display text-2xl font-bold text-highlighted lining-nums">
        {{ stat.value }}
      </dd>
    </div>
  </dl>

  <div
    v-if="primary || secondary"
    class="flex flex-wrap gap-3"
  >
    <UButton
      v-if="primary"
      v-bind="primary.mark"
      :to="primary.to"
      :label="primary.label"
      :color="primary.color"
      :variant="primary.variant"
      :size="primary.size"
      :icon="primary.icon"
      :trailing-icon="primary.ownLook ? 'i-lucide:arrow-right' : undefined"
      :class="primary.ownLook && primary.variant === 'link' && `
        px-0 font-bold text-highlighted underline underline-offset-4
      `"
    />
    <UButton
      v-if="secondary"
      v-bind="secondary.mark"
      :to="secondary.to"
      :label="secondary.label"
      :color="secondary.color"
      :variant="secondary.variant"
      :size="secondary.size"
      :icon="secondary.icon"
      :class="secondary.ownLook && `
        bg-transparent text-highlighted ring-2 ring-current
      `"
    />
  </div>
</template>
