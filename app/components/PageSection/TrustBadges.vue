<script lang="ts" setup>
/**
 * The row of reassurances a shop puts near the top or the end of a
 * page: how you pay, who delivers, and — for a store that answers
 * agents — that it is agent-readable.
 *
 * A STRIP, not a grid: one row that the eye reads in a line. On a desk
 * it is one white bar with the reassurances spread across it; on a
 * phone each is a pill, and the row scrolls sideways under the thumb
 * (with the snap points a swipe expects) instead of wrapping into
 * three uneven rows, which is how five badges laid out at 390px on
 * the demo store — 1, 2 and 2. It sits close under the hero, so it
 * carries only a top margin.
 *
 * `kind: 'ai'` is gated on the tenant's agent-commerce flag rather than
 * on the operator's word, so a store cannot advertise a surface it does
 * not serve.
 */
const props = defineProps<{
  heading?: string
  items?: Array<{
    kind: 'payment' | 'shipping' | 'ai' | 'custom'
    label: string
    image?: ResolvedImage
    icon?: string
    href?: string
    nodeId?: string
  }>
  marquee?: boolean
  surface?: 'default' | 'muted'
}>()

const { t } = useStoreI18n('components/PageSection/TrustBadges')
// Nuxt resolves this literal name to the component at build time; a string in `:is` would draw a `<ulink>` tag.
const ULink = resolveComponent('ULink')
const mark = useBuilderMark()
const linkTo = useLinkTo()
const tenantStore = useTenantStore()

/** How often the moving row repeats its badges: enough that a wide screen never shows its end. */
const MARQUEE_COPIES = 4

const visible = computed(() =>
  (props.items ?? [])
    .filter(item => item.kind !== 'ai' || tenantStore.agentCommerceEnabled)
    .map(item => ({ ...item, picture: readyImage(item.image) })),
)

const wide = useMediaQuery('(min-width: 64rem)')
/**
 * Whether the row itself takes the keyboard, as WCAG's scrollable-region rule
 * asks: it scrolls (below `lg`; the server, which does not know the width,
 * draws it so) and no badge in it is a link.
 */
const takesFocus = computed(() => !wide.value && !visible.value.some(item => Boolean(item.href)))
</script>

<template>
  <PageSectionBand
    v-if="visible.length"
    :heading="heading"
    :surface="surface"
    padding="none"
    class="
      pt-2
      lg:pt-6
    "
    :texts="BAND_TEXTS"
  >
    <!-- Drawn here, not by `UMarquee`: it repeats its slot without saying
         which copy it draws, and each copy of a linked badge was another tab
         stop. Only the first is for the keyboard and a screen reader; every
         copy takes a click or a tap, so never `inert`. -->
    <div
      v-if="marquee"
      class="
        relative flex items-center gap-(--gap) overflow-hidden [--duration:20s]
        [--gap:2rem] backface-hidden
        before:pointer-events-none before:absolute before:inset-y-0
        before:inset-s-0 before:z-2 before:w-1/3 before:bg-linear-to-r
        before:from-default before:to-transparent
        after:pointer-events-none after:absolute after:inset-y-0 after:inset-e-0
        after:z-2 after:w-1/3 after:bg-linear-to-l after:from-default
        after:to-transparent
      "
    >
      <div
        v-for="copy in MARQUEE_COPIES"
        :key="copy"
        :aria-hidden="copy > 1 || undefined"
        class="
          flex w-full min-w-max shrink-0 items-center justify-around gap-(--gap)
          backface-hidden
          motion-safe:animate-[marquee_var(--duration)_linear_infinite]
        "
      >
        <component
          :is="badge.href ? ULink : 'div'"
          v-for="badge in visible"
          :key="badge.label"
          v-bind="mark(badge)"
          :to="badge.href ? linkTo(badge.href) : undefined"
          :tabindex="badge.href && copy > 1 ? -1 : undefined"
          class="
            flex items-center gap-2.5 text-sm font-semibold text-highlighted
          "
        >
          <ImgWithFallback
            v-if="badge.picture"
            :src="badge.picture.path"
            :alt="badge.picture?.alt || badge.label"
            :width="72"
            :height="24"
            fit="contain"
            loading="lazy"
            densities="x1 x2"
            class="h-6 w-auto object-contain"
          />
          <UIcon
            v-else-if="badge.icon"
            :name="badge.icon"
            class="size-4"
          />
          <span :data-builder-text="copy === 1 ? mark.text('/label') : undefined">{{ badge.label }}</span>
        </component>
      </div>
    </div>

    <!-- On a phone the row runs to the viewport's edges, so it can
         scroll there: it takes the container's gutters back as its own
         padding, and the scroll padding keeps a snapped pill off the
         edge. On a desk it is the white bar itself, which does not scroll:
         badges with no room beside the others take a line more. -->
    <ul
      v-else
      :tabindex="takesFocus ? 0 : undefined"
      :aria-label="takesFocus ? heading || t('label') : undefined"
      class="
        -mx-4 flex snap-x snap-mandatory scrollbar-none gap-2 overflow-x-auto
        px-4
        sm:-mx-6 sm:px-6
        lg:mx-0 lg:flex-wrap lg:justify-between lg:gap-4 lg:overflow-visible
        lg:rounded-[1.25rem] lg:border lg:border-default lg:bg-default lg:px-7
        lg:py-4.5
      "
      style="scroll-padding-inline: 1rem"
    >
      <li
        v-for="badge in visible"
        :key="badge.label"
        v-bind="mark(badge)"
        class="
          shrink-0 snap-start
          lg:max-w-full
        "
      >
        <component
          :is="badge.href ? ULink : 'div'"
          :to="badge.href ? linkTo(badge.href) : undefined"
          class="
            flex h-10 items-center gap-2.5 rounded-full border border-default
            bg-default px-3.5 text-sm font-semibold text-highlighted
            lg:h-auto lg:rounded-none lg:border-0 lg:bg-transparent lg:px-0
          "
        >
          <ImgWithFallback
            v-if="badge.picture"
            :src="badge.picture.path"
            :alt="badge.picture?.alt || badge.label"
            :width="72"
            :height="24"
            fit="contain"
            loading="lazy"
            densities="x1 x2"
            class="h-6 w-auto object-contain"
          />
          <UIcon
            v-else-if="badge.icon"
            :name="badge.icon"
            class="size-4 shrink-0"
          />
          <span
            :data-builder-text="mark.text('/label')"
            class="
              whitespace-nowrap
              lg:min-w-0 lg:whitespace-normal
            "
          >{{ badge.label }}</span>
        </component>
      </li>
    </ul>
  </PageSectionBand>
</template>

<i18n lang="yaml">
el:
  label: Σήματα εμπιστοσύνης
en:
  label: Trust badges
</i18n>
