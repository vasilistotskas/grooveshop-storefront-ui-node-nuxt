<script lang="ts" setup>
/**
 * `features_grid` in its magazine look (`look: 'magazine'`), every design: large
 * rounded cards without a frame, each a tint of the store's primary colour, or
 * the page's own ground on a band painted in that tint. The closing card is on
 * ink, with its button across it.
 *
 * `decor` belongs to the usual look and draws nothing here. The rest is what
 * `PageSection/FeaturesGrid` hands on, its buttons already read.
 */
defineProps<{
  heading?: string
  body?: string
  items: Array<{ title: string, text?: string, icon?: string, nodeId?: string }>
  columns: number
  marker?: FeatureMarker
  phoneLayout?: 'row'
  prompt?: { title: string, text?: string }
  surface?: BandGround
  button?: ButtonElement
  promptAction?: ButtonElement
  /** Where the closing card goes, also while its button has no label to draw. */
  promptTo?: string
}>()

const mark = useBuilderMark()

// Whole class strings, so Tailwind sees every one at build time.
const COLUMN_CLASSES: Record<number, string> = {
  1: '',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-2 lg:grid-cols-3',
  4: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
}
</script>

<template>
  <PageSectionBandMagazine
    :heading="heading"
    :subheading="body"
    :button="button"
    :surface="surface"
    :padding="surface === 'primary' ? 'md' : 'sm'"
  >
    <PageSectionPhoneRow
      :row="phoneLayout === 'row'"
      :label="heading"
    >
      <component
        :is="marker === 'number' ? 'ol' : 'ul'"
        class="gap-5"
        :class="[phoneLayout === 'row' ? `
          flex
          sm:grid
        ` : 'grid grid-cols-1', COLUMN_CLASSES[columns]]"
      >
        <li
          v-for="(item, index) in items"
          :key="index"
          v-bind="mark(item)"
          class="flex flex-col gap-3.5 rounded-3xl p-7"
          :class="[
            bandGroundClass(surface === 'primary' ? 'muted' : 'soft'),
            phoneLayout === 'row' && PHONE_ROW_ITEM,
          ]"
        >
          <PageSectionSeal
            v-if="marker"
            :marker="marker"
            :title="item.title"
            :index="index"
          />
          <UIcon
            v-else-if="item.icon"
            :name="item.icon"
            class="size-8 text-highlighted"
          />
          <h3
            class="
              font-display text-[26px] leading-[1.1] font-bold wrap-break-word
              text-highlighted
            "
          >
            {{ item.title }}
          </h3>
          <p
            v-if="item.text"
            class="text-[15.5px]/relaxed whitespace-pre-line text-muted"
          >
            {{ item.text }}
          </p>
        </li>

        <li
          v-if="prompt"
          class="relative flex flex-col gap-3.5 rounded-3xl p-7"
          :class="[bandGroundClass('ink'), phoneLayout === 'row' && PHONE_ROW_ITEM]"
        >
          <h3
            class="
              font-display text-3xl leading-[1.1] font-bold wrap-break-word
              text-highlighted
            "
          >
            <NuxtLink
              v-if="promptTo && !promptAction"
              :to="promptTo"
              class="
                after:absolute after:inset-0 after:rounded-3xl
                focus-visible:outline-none
                focus-visible:after:outline-3
                focus-visible:after:outline-offset-3
              "
            >
              {{ prompt.title }}
            </NuxtLink>
            <template v-else>
              {{ prompt.title }}
            </template>
          </h3>
          <p
            v-if="prompt.text"
            class="text-[15.5px]/relaxed text-muted"
          >
            {{ prompt.text }}
          </p>
          <UButton
            v-if="promptAction"
            v-bind="promptAction.mark"
            :to="promptAction.to"
            :label="promptAction.label"
            :color="promptAction.color"
            :variant="promptAction.variant"
            :size="promptAction.size"
            :icon="promptAction.icon"
            class="mt-auto w-full justify-center"
          />
        </li>
      </component>
    </PageSectionPhoneRow>
  </PageSectionBandMagazine>
</template>
