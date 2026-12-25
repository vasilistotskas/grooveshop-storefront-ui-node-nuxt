<script lang="ts" setup>
/**
 * What the store promises, in cells.
 *
 * `decor` decides how the cells are drawn:
 * - `framed` — one bordered box divided by rules, for parts of a single
 *   promise rather than a list of separate ones;
 * - `gradient_tiles` — the icon sits on a gradient tile;
 * - `none` — the plain cell.
 *
 * `marker` puts a seal in place of the icon (`PageSection/Seal`), and
 * `phoneLayout: 'row'` runs the cells as a row to swipe on a phone
 * (`PageSection/PhoneRow`). `look: 'magazine'` draws the same parts as
 * `PageSection/FeaturesGridMagazine`.
 *
 * `prompt` is the cell at the end that answers "what if mine is not one
 * of these?", which is a link rather than a feature: the whole card goes
 * where its `promptButton` part goes.
 *
 * The link to the full list (`seeAllButton`) and the card's button
 * (`promptButton`) are its parts (`useButtonElement`): the band's own
 * button and a text link with an arrow while the merchant chooses neither
 * colour nor style.
 */
const props = withDefaults(defineProps<{
  /** The operator's section title; `heading` wins when both are set. */
  title?: string
  heading?: string
  /** A standfirst under the heading. */
  body?: string
  items?: Array<{ title: string, text?: string, icon?: string, nodeId?: string }>
  columns?: number
  decor?: 'none' | 'gradient_tiles' | 'framed'
  /** A seal in place of the icon. */
  marker?: FeatureMarker
  phoneLayout?: 'row'
  look?: 'magazine'
  prompt?: { title: string, text?: string }
  surface?: 'default' | 'muted' | 'primary'
  seeAllButton?: ButtonElementProps
  promptButton?: ButtonElementProps
}>(), {
  columns: 3,
  decor: 'none',
})

const mark = useBuilderMark()
const linkTo = useLinkTo()
const buttonElement = useButtonElement()

// Static class map so Tailwind sees every variant at build time.
const COLUMN_CLASSES: Record<number, string> = {
  1: 'lg:grid-cols-1',
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
}

const columnsClass = computed(
  () => COLUMN_CLASSES[props.columns] ?? COLUMN_CLASSES[3],
)

const framed = computed(() => props.decor === 'framed')
const row = computed(() => props.phoneLayout === 'row')

const button = computed(() => buttonElement(props.seeAllButton, bandButtonLook(props.surface, props.look)))

const promptAction = computed(() => buttonElement(props.promptButton, props.look === 'magazine'
  ? { color: 'secondary', variant: 'solid', size: 'xl' }
  : { color: 'neutral', variant: 'link', size: 'md' }))

/** Where the card goes: its button's link, also while the button has no label to draw. */
const promptTo = computed(() => props.promptButton?.to ? linkTo(props.promptButton.to) : undefined)
</script>

<template>
  <PageSectionFeaturesGridMagazine
    v-if="look === 'magazine' && items?.length"
    :heading="heading || title"
    :body="body"
    :items="items"
    :columns="columns"
    :marker="marker"
    :phone-layout="phoneLayout"
    :prompt="prompt"
    :surface="surface"
    :button="button"
    :prompt-action="promptAction"
    :prompt-to="promptTo"
  />
  <PageSectionBand
    v-else-if="items?.length"
    :heading="heading || title"
    :subheading="body"
    :button="button"
    :surface="surface"
  >
    <PageSectionPhoneRow
      :row="row"
      :label="heading || title"
    >
      <div
        :class="[
          row ? `
            flex gap-px
            sm:grid sm:grid-cols-2
          ` : `
            grid grid-cols-1 gap-px
            sm:grid-cols-2
          `,
          columnsClass,
          framed
            ? ['rounded-xl bg-accented ring ring-default', row ? `
              max-sm:w-max
              sm:overflow-hidden
            ` : 'overflow-hidden']
            : 'gap-5 bg-transparent',
        ]"
      >
        <UPageFeature
          v-for="(item, idx) in items"
          :key="idx"
          v-bind="mark(item)"
          orientation="vertical"
          :class="row && PHONE_ROW_ITEM"
          :icon="marker ? undefined : item.icon"
          :title="item.title"
          :description="item.text"
          :ui="{
            root: framed
              ? 'bg-default p-6'
              : 'rounded-xl bg-default p-6 ring ring-default',
            title: 'font-display text-base font-semibold text-highlighted',
            description: 'text-sm text-muted',
            leadingIcon: decor === 'gradient_tiles'
              ? 'text-(--ui-on-secondary)'
              : 'text-secondary',
            leading: decor === 'gradient_tiles' && !marker
              ? `
                mb-4 flex size-11 items-center justify-center rounded-lg
                bg-secondary
              `
              : 'mb-4',
          }"
        >
          <template
            v-if="marker"
            #leading
          >
            <PageSectionSeal
              :marker="marker"
              :title="item.title"
              :index="idx"
            />
          </template>
        </UPageFeature>

        <UPageCard
          v-if="prompt"
          :title="prompt.title"
          :description="prompt.text"
          :to="promptTo"
          variant="soft"
          :class="row && PHONE_ROW_ITEM"
          :ui="{
            root: framed ? 'rounded-none' : undefined,
            title: 'font-display text-base font-semibold',
            description: 'text-sm',
          }"
        >
          <template
            v-if="promptAction"
            #footer
          >
            <UButton
              v-bind="promptAction.mark"
              :label="promptAction.label"
              :to="promptAction.to"
              :color="promptAction.color"
              :variant="promptAction.variant"
              :size="promptAction.size"
              :icon="promptAction.icon"
              :trailing-icon="promptAction.ownLook ? 'i-heroicons-arrow-right' : undefined"
              :class="promptAction.ownLook && 'p-0'"
            />
          </template>
        </UPageCard>
      </div>
    </PageSectionPhoneRow>
  </PageSectionBand>
</template>
