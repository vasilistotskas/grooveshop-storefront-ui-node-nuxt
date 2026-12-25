<script lang="ts" setup>
/**
 * `hero_banner` in one of its layouts (`layout`), every design. The copy never
 * sits on the photograph: it always has a ground of its own.
 *
 * - `ring`: the store's primary tint, the copy beside the photograph in a
 *   dashed ring. `decor` orbs are three dots on the ring, and `backdropLetter`
 *   a letter drawn huge and faint behind the copy.
 * - `card`: the photograph from edge to edge with a card of the copy pulled up
 *   over its lower edge. Below the page's first section its heading is an h2:
 *   it is a band in the middle of a page then (`ownsHeading` in
 *   `shared/pageSections.ts` says the same).
 * - `type`: the copy alone, large, on the muted ground; also what the other two
 *   are without a photograph to show.
 *
 * The card is pulled up by exactly its own padding, so the photograph's lower
 * edge never crosses a line of its text: axe cannot tell what a paragraph is
 * painted on when one line has the photograph behind it and the next does not.
 * The letter is the band's own `::before` for the same reason, clipped by it.
 */
// The section hands over every setting it has; the ones these layouts do not
// draw must not fall through onto the band as DOM attributes.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  layout: 'ring' | 'card' | 'type'
  heading?: string
  subheading?: string
  eyebrow?: string
  image?: ImageElementProps
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  stats?: Array<{ value: string, label: string, nodeId?: string }>
  decor?: 'none' | 'orbs' | 'gradient'
  backdropLetter?: string
  theme?: 'light' | 'dark' | 'auto'
}>()

const leadsPage = useLeadsPage()
const place = useTrackingSection()
const { isMobileOrTablet } = useDevice()
const imageElement = useImageElement()
const buttonElement = useButtonElement()

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, isMobileOrTablet.value))
const alt = computed(() => imagePartAlt(picture.value, shown.value, props.heading || ''))

const drawn = computed(() => shown.value ? props.layout : 'type')
const ring = computed(() => drawn.value === 'ring')
/** Whether the section is the first of its page: its photograph is what a visitor sees first. */
const first = computed(() => (place?.().position ?? 0) === 0)
const ownHeading = useHeroHeading()
const headingTag = computed(() => props.layout === 'card' && !first.value ? 'h2' : ownHeading.value)
const urgent = computed(() => leadsPage && (ring.value || first.value))

/** `dark` holds the band in the dark scheme on either page mode, copy and ground together. */
const scheme = computed(() => props.theme === 'dark' ? colorSchemeClass('dark') : undefined)

// On the card, which holds a line or two, the first button is a text link.
const primary = computed(() => buttonElement(props.primaryButton, drawn.value === 'card'
  ? { color: 'neutral', variant: 'link', size: 'xl' }
  : { color: 'neutral', variant: 'solid', size: 'xl' }))
const secondary = computed(() => buttonElement(props.secondaryButton, { color: 'neutral', variant: 'outline', size: 'xl' }))

const promotion = usePromotionTracking(() => props.heading || props.subheading || alt.value)
</script>

<template>
  <section
    v-if="drawn === 'card'"
    v-bind="promotion()"
    class="relative w-full pb-[clamp(48px,5vw,72px)]"
    :class="[scheme, bandGroundClass('muted')]"
    :data-band-ground="scheme ? undefined : 'muted'"
  >
    <!-- The band runs from near-square on a phone to 2.4:1 on a desk, so the
         files keep the photograph's own ratio (no height) and `object-cover`
         crops in the browser. Each `sizes` entry is the width the photograph is
         DRAWN at: the 360px-tall band of a phone covers ~800px of it. -->
    <ImgWithFallback
      v-bind="picture?.mark"
      :src="shown?.path"
      :alt="alt"
      sizes="xs:800px md:100vw lg:100vw xl:100vw xxl:100vw"
      class="block h-[clamp(360px,42vw,600px)] w-full object-cover"
      fit="cover"
      densities="x1 x2"
      :loading="urgent ? 'eager' : 'lazy'"
      :fetchpriority="urgent ? 'high' : undefined"
      :preload="urgent"
    />
    <div class="mx-auto w-full max-w-7xl px-6">
      <div
        class="
          relative -mt-(--card-pad) flex max-w-140 flex-col items-start gap-4
          rounded-[28px] p-(--card-pad) shadow-(--ds-raised-shadow)
          [--card-pad:clamp(28px,3.5vw,44px)]
        "
        :class="bandGroundClass('muted')"
      >
        <PageSectionEyebrow
          v-if="eyebrow"
          :text="eyebrow"
          class="text-muted"
        />
        <component
          :is="headingTag"
          v-if="heading"
          class="
            max-w-full font-display text-[clamp(32px,3.4vw,48px)] leading-[1.05]
            font-extrabold tracking-[-0.01em] wrap-break-word text-highlighted
          "
        >
          {{ heading }}
        </component>
        <p
          v-if="subheading"
          class="text-[17px]/relaxed text-muted"
        >
          {{ subheading }}
        </p>
        <PageSectionHeroBannerFacts
          :stats="stats"
          :primary="primary"
          :secondary="secondary"
        />
      </div>
    </div>
  </section>

  <section
    v-else
    v-bind="promotion()"
    class="relative isolate w-full overflow-hidden"
    :class="[
      scheme,
      bandGroundClass(ring ? 'primary' : 'muted'),
      ring && backdropLetter && 'backdrop-letter',
    ]"
    :data-letter="ring && backdropLetter ? backdropLetter : undefined"
    :data-band-ground="scheme ? undefined : ring ? 'primary' : 'muted'"
  >
    <div
      class="mx-auto w-full max-w-7xl px-6"
      :class="ring
        ? `
          grid grid-cols-[repeat(auto-fit,minmax(min(500px,100%),1fr))]
          items-center gap-14 pt-[clamp(48px,6vw,88px)]
          pb-[clamp(64px,7vw,104px)]
        `
        : 'pt-[clamp(40px,5vw,72px)] pb-[clamp(24px,3vw,40px)]'"
    >
      <div
        class="flex flex-col items-start"
        :class="ring ? 'gap-7' : 'gap-4.5'"
      >
        <p
          v-if="eyebrow && ring"
          class="
            inline-flex items-center gap-2.5 rounded-full border-[1.5px]
            border-dashed border-current px-4 py-2 text-[13.5px] font-semibold
          "
        >
          <span
            aria-hidden="true"
            class="block size-2.25 shrink-0 rounded-full bg-current"
          />
          {{ eyebrow }}
        </p>
        <PageSectionEyebrow
          v-else-if="eyebrow"
          :text="eyebrow"
          class="text-muted"
        />

        <!-- One long word alone can be wider than a 320px phone at this size:
             it breaks there, and only there. -->
        <component
          :is="headingTag"
          v-if="heading"
          class="
            max-w-full font-display font-extrabold tracking-[-0.02em]
            text-balance wrap-break-word text-highlighted
          "
          :class="ring
            ? 'text-[clamp(50px,6.6vw,96px)] leading-[0.98]'
            : `
              text-[clamp(40px,5vw,72px)] leading-none hyphens-auto
              lg:max-w-215
            `"
        >
          {{ heading }}
        </component>

        <p
          v-if="subheading"
          class="text-pretty"
          :class="ring
            ? 'max-w-[32em] text-[clamp(18px,1.5vw,21px)] leading-[1.6]'
            : 'max-w-215 text-[19px]/relaxed text-muted'"
        >
          {{ subheading }}
        </p>

        <PageSectionHeroBannerFacts
          :stats="stats"
          :primary="primary"
          :secondary="secondary"
        />
      </div>

      <div
        v-if="ring"
        class="flex justify-center py-2"
      >
        <div
          class="
            relative aspect-square w-[min(540px,100%)] rounded-full border-2
            border-dashed border-current p-3.5
          "
        >
          <ImgWithFallback
            v-bind="picture?.mark"
            :src="shown?.path"
            :alt="alt"
            :width="1080"
            :height="1080"
            sizes="xs:90vw sm:90vw md:540px"
            class="block size-full rounded-full object-cover"
            fit="cover"
            densities="x1 x2"
            :loading="urgent ? 'eager' : 'lazy'"
            :fetchpriority="urgent ? 'high' : undefined"
            :preload="urgent"
          />
          <template v-if="decor === 'orbs'">
            <span
              v-for="dot in ['top-4.5 right-8.5 size-5.5', 'top-13 right-1.5 size-3.75', '-top-1 right-18.5 size-3']"
              :key="dot"
              aria-hidden="true"
              class="absolute block rounded-full"
              :class="[BAND_ACCENT, dot]"
            />
          </template>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* The empty alternative text after the slash keeps the letter out of the
   accessibility tree. */
.backdrop-letter::before {
  content: attr(data-letter) / '';
  position: absolute;
  bottom: -330px;
  left: -90px;
  z-index: -10;
  font-family: var(--font-display);
  font-size: 980px;
  font-weight: 900;
  line-height: 1;
  color: color-mix(in srgb, currentcolor 7%, transparent);
  pointer-events: none;
  user-select: none;
}
</style>
