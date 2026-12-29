<script lang="ts" setup>
/**
 * The frame every page-builder section renders inside.
 *
 * A page built from sections is a stack of full-width BANDS: each owns
 * the viewport's width, its own ground, and a rule against its
 * neighbour. The container lives INSIDE the band rather than around the
 * stack, which is what lets one section paint edge to edge (a hero, a
 * photo strip) while the next keeps the store's measure.
 *
 * `surface` alternates the warm ground (`muted`) and the white raised
 * band (`default`), which carries a hairline above and below as the
 * design draws it, one between two of them (`band-ruled`, `main.css`); `inverted` is the ink band (the offers). The ground
 * and the white are one step apart in both colour modes on purpose
 * (`app/assets/css/main.css`). The other grounds are `bandGroundClass`'s:
 * on `primary` the muted text would not read, so the heading row's lines take
 * the page's strongest text there.
 *
 * The heading block is here rather than in each section because it is
 * the same three lines everywhere — eyebrow, heading, standfirst — and
 * because a section that writes its own drifts: the previous sections
 * each carried their own `<h2 class="mb-4 text-2xl font-bold">`, with
 * the operator's `title` as the only input and no way to add a line
 * under it or a link beside it.
 *
 * Below `sm` the heading row stacks: the heading and its sub-line take the
 * whole width and the link goes under them, where beside them it squeezed a
 * heading into a word per line at 390px. The link's hit area is at least
 * 44px tall there (WCAG 2.5.8 target size, 2.5.5 on a phone); from `sm` up
 * the row and the link are as they were.
 *
 * `look: 'bold'` hands the band to `PageSection/BandBold`, the heavier heading
 * row of a section set in its bold look, and `look: 'magazine'` to
 * `PageSection/BandMagazine`; left out, this one as it always was.
 */
const props = withDefaults(defineProps<{
  /** Which page surface this band paints. */
  surface?: BandGround | 'inverted'
  /**
   * The colour scheme the band is drawn in: `light` or `dark` in both of the
   * page's modes, every token inside with it (`colorSchemeClass`), or the
   * page's own.
   */
  colorScheme?: SectionColorScheme
  /** Small line above the heading. */
  eyebrow?: string
  heading?: string
  /** One line under the heading. */
  subheading?: string
  /**
   * The link at the end of the heading row ("See all"), as drawn: the
   * section's `seeAllButton` part (`useButtonElement`). A colour or style the
   * merchant left to the band is the band's own: neutral, outlined, or solid
   * in the volt on the ink band, with its arrow.
   */
  button?: ButtonElement
  /** The settings those words are, for the editor's canvas. */
  texts?: BandTexts
  /** Vertical rhythm. `none` is for a band that paints its own. */
  padding?: 'none' | 'sm' | 'md'
  /**
   * `lg` is the heading of a band that leads with it (the offers): set
   * larger, and on a phone its link goes under it rather than beside.
   */
  headingSize?: 'md' | 'lg'
  /** Where the heading row stands, over content that stands there too: left out, at the edge the text is read from. */
  align?: 'center' | 'end'
  /** `narrow`: the heading row and what is under it in a column in the middle of the page, for prose (WCAG 1.4.8: 80 characters a line). */
  width?: 'narrow'
  /** Drop the container for a band that runs edge to edge. */
  bleed?: boolean
  /** The section's look: `PageSection/BandBold` or `PageSection/BandMagazine`. */
  look?: 'bold' | 'magazine'
  /** In the bold look: where the link goes on a phone (`PageSection/BandBold`). */
  phoneCta?: 'inline' | 'below' | 'none'
  /** In the bold look: a shorter link text for the phone's row. */
  phoneCtaText?: string
}>(), {
  surface: 'default',
  padding: 'md',
  headingSize: 'md',
})

defineSlots<{
  default(props: object): unknown
  /** Replaces the whole heading row. */
  header(props: object): unknown
}>()

/**
 * Resolved here rather than named as a string in `:is`. A string that
 * is not a native tag renders as an unknown ELEMENT — `<UContainer>`
 * reached the document verbatim, carrying none of the container's
 * measure or gutters, and every band on the page lost its frame.
 */
const mark = useBuilderMark()
const container = computed(() =>
  props.bleed ? 'div' : resolveComponent('UContainer'),
)

/** The bold look keeps to the page's surfaces. */
const boldSurface = computed(() => props.surface === 'muted' || props.surface === 'inverted' ? props.surface : 'default')

const ALIGNED = { center: 'flex-col items-center text-center', end: 'flex-col items-end text-end' } as const

/** The colour of the heading row's small lines. */
const lineColour = computed(() => props.surface === 'primary' ? 'text-highlighted' : 'text-muted')
</script>

<template>
  <PageSectionBandBold
    v-if="look === 'bold'"
    :surface="boldSurface"
    :color-scheme="colorScheme"
    :eyebrow="eyebrow"
    :heading="heading"
    :subheading="subheading"
    :button="button"
    :texts="texts"
    :padding="padding"
    :bleed="bleed"
    :phone-cta="phoneCta"
    :phone-cta-text="phoneCtaText"
  >
    <template
      v-if="$slots.header"
      #header
    >
      <slot name="header" />
    </template>
    <slot />
  </PageSectionBandBold>
  <PageSectionBandMagazine
    v-else-if="look === 'magazine'"
    :surface="surface === 'inverted' ? 'ink' : surface"
    :color-scheme="colorScheme"
    :eyebrow="eyebrow"
    :heading="heading"
    :subheading="subheading"
    :button="button"
    :texts="texts"
  >
    <slot />
  </PageSectionBandMagazine>
  <section
    v-else
    :class="[
      'w-full',
      colorSchemeClass(colorScheme),
      surface === 'muted' && BAND_MUTED,
      surface === 'default' && 'band-ruled bg-default',
      surface === 'inverted' && 'bg-inverted text-inverted',
      (surface === 'soft' || surface === 'primary' || surface === 'ink') && bandGroundClass(surface),
      padding === 'md' && `
        py-12
        lg:py-22
      `,
      padding === 'sm' && `
        py-8
        lg:py-14
      `,
    ]"
  >
    <component
      :is="container"
      class="
        flex flex-col gap-5
        lg:gap-7
      "
      :class="width === 'narrow' && 'max-w-3xl'"
    >
      <slot name="header">
        <div
          v-if="heading || subheading || eyebrow || button"
          class="flex justify-between gap-4"
          :class="align ? ALIGNED[align] : headingSize === 'lg'
            ? `
              flex-col items-start gap-3.5
              lg:flex-row lg:items-end lg:gap-4
            `
            : `
              flex-col items-start
              sm:flex-row sm:items-end
            `"
        >
          <div
            class="flex max-w-full min-w-0 flex-col"
            :class="headingSize === 'lg' ? 'gap-2' : 'gap-1.5'"
          >
            <p
              v-if="eyebrow"
              :data-builder-text="mark.text(texts?.eyebrow)"
              class="text-xs font-bold tracking-[0.08em] uppercase"
              :class="surface === 'inverted' ? 'text-(--ui-volt-on-inverted)' : lineColour"
            >
              {{ eyebrow }}
            </p>
            <h2
              v-if="heading"
              :data-builder-text="mark.text(texts?.heading)"
              class="
                font-display font-bold tracking-[-0.02em] text-balance
                wrap-break-word
              "
              :class="[
                surface === 'inverted' ? 'text-inverted' : 'text-highlighted',
                headingSize === 'lg'
                  ? `
                    text-[1.875rem]/[1.05]
                    lg:text-[2.75rem]/[1.05]
                  `
                  : `
                    text-[1.625rem]/[1.1]
                    lg:text-4xl/[1.1]
                  `,
              ]"
            >
              {{ heading }}
            </h2>
            <p
              v-if="subheading"
              :data-builder-text="mark.text(texts?.subheading)"
              class="
                max-w-2xl text-sm
                lg:text-base
              "
              :class="surface === 'inverted' ? 'text-inverted/75' : lineColour"
            >
              {{ subheading }}
            </p>
          </div>

          <PageSectionButton
            v-if="button"
            :button="button"
            :trailing-icon="button.arrow ? 'i-heroicons-arrow-right' : undefined"
            :class="surface === 'inverted' && button.ownLook && `
              bg-volt text-on-volt
              hover:bg-volt/90
            `"
            class="
              min-h-11 shrink-0
              sm:min-h-0
            "
          />
        </div>
      </slot>

      <slot />
    </component>
  </section>
</template>
