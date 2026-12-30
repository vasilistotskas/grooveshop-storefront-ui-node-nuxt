<script lang="ts" setup>
/**
 * What the store promises, in cells: a title, a line and an icon each, and what
 * else the merchant gave one (a picture, a link, elements of its own).
 *
 * `decor` decides how the cells are drawn:
 * - `framed` — one bordered box divided by rules, for parts of a single
 *   promise rather than a list of separate ones;
 * - `gradient_tiles` — the icon sits on a gradient tile;
 * - `none` — the plain cell.
 *
 * `marker` puts a seal in place of the icon (`PageSection/Seal`), and
 * `phoneLayout: 'row'` runs the cells as a row to swipe on a phone
 * (`PageSection/PhoneRow`). `layout: 'uneven'` packs the cards in columns
 * (`UPageColumns`), each as tall as what it holds, so `framed`, one box of
 * equal cells, does not apply to it. `look: 'magazine'` draws the same parts as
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
  /** A small line above the heading. */
  eyebrow?: string
  heading?: string
  /** A standfirst under the heading. */
  body?: string
  items?: FeatureItemProps[]
  columns?: number
  layout?: 'uneven'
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
const drawnElements = useElementGroup()

const UPageColumns = resolveComponent('UPageColumns')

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

const uneven = computed(() => props.layout === 'uneven')
const framed = computed(() => props.decor === 'framed' && !uneven.value)
const row = computed(() => props.phoneLayout === 'row')

/** The cards, each link as the address it goes to. */
const cards = computed(() => (props.items ?? []).map(item => ({ ...item, to: item.to ? linkTo(item.to) : undefined })))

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
    :eyebrow="eyebrow"
    :heading="heading || title"
    :body="body"
    :items="cards"
    :columns="columns"
    :uneven="uneven"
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
    :eyebrow="eyebrow"
    :heading="heading || title"
    :subheading="body"
    :texts="{ ...BAND_TEXTS, subheading: '/body' }"
    :button="button"
    :surface="surface"
  >
    <PageSectionPhoneRow
      :row="row"
      :label="heading || title"
    >
      <component
        :is="uneven ? UPageColumns : 'div'"
        :class="uneven ? unevenColumnsClass(columns, row) : [
          row ? `
            flex
            sm:grid sm:grid-cols-2
          ` : `
            grid grid-cols-1
            sm:grid-cols-2
          `,
          columnsClass,
          framed
            ? ['gap-px rounded-xl bg-accented ring ring-default', row ? `
              max-sm:w-max
              sm:overflow-hidden
            ` : 'overflow-hidden']
            : 'gap-5',
        ]"
      >
        <UPageCard
          v-for="(item, idx) in cards"
          :key="idx"
          v-bind="mark(item)"
          :as="{ title: 'h3' }"
          :class="row && PHONE_ROW_ITEM"
          :icon="marker ? undefined : item.icon"
          :description="item.text"
          :ui="{
            root: ['isolate', framed ? 'rounded-sm ring-0' : 'rounded-xl'],
            container: 'p-6',
            header: 'self-stretch',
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
            v-if="readyImage(item.image)"
            #header
          >
            <PageSectionCardPicture
              :image="item.image"
              :decorative="item.imageDecorative"
              :whole="uneven"
              :columns="{ sm: uneven && columns === 1 ? 1 : 2, lg: columns, xl: columns }"
              :row="row"
              class="rounded-lg"
            />
          </template>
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
          <template #title>
            <span
              v-if="mark.onCanvas && !item.to"
              :data-builder-text="mark.text('/title')"
            >{{ item.title }}</span>
            <PageSectionCardTitle
              v-else
              :data-builder-text="mark.text('/title')"
              :title="item.title"
              :to="item.to"
              class="
                underline-offset-4
                after:rounded-xl
                hover:underline
              "
            />
          </template>
          <template
            v-if="mark.onCanvas && item.text"
            #description
          >
            <span :data-builder-text="mark.text('/text')">{{ item.text }}</span>
          </template>
          <template
            v-if="drawnElements({ elements: item.elements }).length"
            #footer
          >
            <PageSectionCardElements :elements="item.elements" />
          </template>
        </UPageCard>

        <UPageCard
          v-if="prompt"
          :as="{ title: 'h3' }"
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
            v-if="mark.onCanvas"
            #title
          >
            <span :data-builder-text="mark.text('/prompt/title')">{{ prompt.title }}</span>
          </template>
          <template
            v-if="mark.onCanvas && prompt.text"
            #description
          >
            <span :data-builder-text="mark.text('/prompt/text')">{{ prompt.text }}</span>
          </template>
          <template
            v-if="promptAction"
            #footer
          >
            <PageSectionButton
              :button="promptAction"
              :trailing-icon="promptAction.arrow ? 'i-heroicons-arrow-right' : undefined"
              :class="promptAction.ownLook && 'p-0'"
            />
          </template>
        </UPageCard>
      </component>
    </PageSectionPhoneRow>
  </PageSectionBand>
</template>
