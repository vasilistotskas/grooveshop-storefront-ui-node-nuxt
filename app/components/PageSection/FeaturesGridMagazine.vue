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
  eyebrow?: string
  heading?: string
  body?: string
  /** The cards, each link already the address it goes to. */
  items: FeatureItemProps[]
  columns: number
  /** Columns of uneven height in place of the grid. */
  uneven?: boolean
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
const UPageColumns = resolveComponent('UPageColumns')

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
    :eyebrow="eyebrow"
    :heading="heading"
    :subheading="body"
    :texts="{ ...BAND_TEXTS, subheading: '/body' }"
    :button="button"
    :surface="surface"
    :padding="surface === 'primary' ? 'md' : 'sm'"
  >
    <PageSectionPhoneRow
      :row="phoneLayout === 'row'"
      :label="heading"
    >
      <component
        :is="uneven ? UPageColumns : marker === 'number' ? 'ol' : 'ul'"
        :as="uneven ? marker === 'number' ? 'ol' : 'ul' : undefined"
        :class="uneven ? unevenColumnsClass(columns, phoneLayout === 'row') : [`
          gap-5
        `, phoneLayout === 'row' ? `
          flex
          sm:grid
        ` : 'grid grid-cols-1', COLUMN_CLASSES[columns]]"
      >
        <li
          v-for="(item, index) in items"
          :key="index"
          v-bind="mark(item)"
          class="relative isolate flex flex-col gap-3.5 rounded-3xl p-7"
          :class="[
            bandGroundClass(surface === 'primary' ? 'muted' : 'soft'),
            phoneLayout === 'row' && PHONE_ROW_ITEM,
          ]"
        >
          <PageSectionCardPicture
            :image="item.image"
            :decorative="item.imageDecorative"
            :whole="uneven"
            :columns="{ sm: Math.min(columns, 2), lg: uneven ? columns : Math.min(columns, 3), xl: columns }"
            :row="phoneLayout === 'row'"
            class="rounded-2xl"
          />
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
            :data-builder-text="mark.text('/title')"
            class="
              font-display text-[26px] leading-[1.1] font-bold wrap-break-word
              text-highlighted
            "
          >
            <PageSectionCardTitle
              :title="item.title"
              :to="item.to"
              class="
                underline-offset-4
                after:rounded-3xl
                hover:underline
              "
            />
          </h3>
          <p
            v-if="item.text"
            :data-builder-text="mark.text('/text')"
            class="text-[15.5px]/relaxed whitespace-pre-line text-muted"
          >
            {{ item.text }}
          </p>
          <PageSectionCardElements
            :elements="item.elements"
            tinted
            class="mt-auto pt-1"
          />
        </li>

        <li
          v-if="prompt"
          class="relative isolate flex flex-col gap-3.5 rounded-3xl p-7"
          :class="[bandGroundClass('ink'), phoneLayout === 'row' && PHONE_ROW_ITEM]"
        >
          <h3
            :data-builder-text="mark.text('/prompt/title')"
            class="
              font-display text-3xl leading-[1.1] font-bold wrap-break-word
              text-highlighted
            "
          >
            <PageSectionCardTitle
              :title="prompt.title"
              :to="promptAction ? undefined : promptTo"
              class="after:rounded-3xl"
            />
          </h3>
          <p
            v-if="prompt.text"
            :data-builder-text="mark.text('/prompt/text')"
            class="text-[15.5px]/relaxed text-muted"
          >
            {{ prompt.text }}
          </p>
          <PageSectionButton
            v-if="promptAction"
            :button="promptAction"
            class="mt-auto w-full justify-center"
          />
        </li>
      </component>
    </PageSectionPhoneRow>
  </PageSectionBandMagazine>
</template>
