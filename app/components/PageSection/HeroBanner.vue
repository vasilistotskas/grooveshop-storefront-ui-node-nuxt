<script lang="ts" setup>
/**
 * The top of a page: one picture, one promise, one ask.
 *
 * Two readings, chosen by whether the operator gave it artwork:
 * - with an image, the copy sits over the photograph and `theme` says
 *   which way it reads;
 * - without, the band is typographic on the raised surface, in the dark
 *   colour scheme when `theme` is `dark`, and `decor` adds the orbs or the
 *   gradient wash behind it.
 *
 * `layout` draws the same parts another way, in none of which the copy sits on
 * the photograph (`PageSection/HeroBannerLayout`).
 *
 * A phone crops a hero differently from a desk, so `mobileImage` is
 * a separate artwork rather than the same one squeezed. This is the
 * page's LCP: the image loads eagerly at high priority and carries
 * explicit dimensions.
 */
const props = withDefaults(defineProps<{
  heading?: string
  subheading?: string
  eyebrow?: string
  /** The `image` part (`hero_banner`'s `static`). */
  image?: ImageElementProps
  /** The `button` parts (`hero_banner`'s `static`). */
  primaryButton?: ButtonElementProps
  secondaryButton?: ButtonElementProps
  /** Proof under the copy — "500+ orders", "24h delivery". */
  stats?: Array<{ value: string, label: string, nodeId?: string }>
  overlayOpacity?: number
  decor?: 'none' | 'orbs' | 'gradient'
  align?: 'left' | 'center'
  theme?: 'light' | 'dark' | 'auto'
  layout?: 'ring' | 'card' | 'type'
  /** The `ring` layout's letter, drawn huge and faint behind the copy. */
  backdropLetter?: string
}>(), {
  align: 'center',
  theme: 'auto',
})

const mark = useBuilderMark()
const imageElement = useImageElement()
const buttonElement = useButtonElement()
const leadsPage = useLeadsPage()
const headingTag = useHeroHeading()
const { isMobileOrTablet } = useDevice()

const picture = computed(() => imageElement(props.image))
const shown = computed(() => imagePartShown(picture.value, isMobileOrTablet.value))

const artwork = computed(() => shown.value?.path)

/** Whether there is an image to draw: the one selected for this device, so a phone with only its own image still has one. */
const hasImage = computed(() => !!artwork.value)

const alt = computed(() => imagePartAlt(picture.value, shown.value, props.heading || ''))

const primary = computed(() => buttonElement(props.primaryButton, { color: 'secondary', variant: 'solid', size: 'xl' }))
const secondary = computed(() => buttonElement(props.secondaryButton, { color: 'neutral', variant: 'outline', size: 'xl' }))

/**
 * Copy over a photograph is light by default, because the overlay
 * darkens the artwork underneath it. `auto` on a band with no artwork
 * means the page's own text colours.
 */
const inverted = computed(
  () => hasImage.value && props.theme !== 'light',
)

/**
 * `dark` with no artwork has no photograph to darken the ground, so the
 * band is drawn in the dark colour scheme instead: its ground and its
 * copy switch together (`colorSchemeClass`), never white copy on the
 * page's light ground.
 */
const scheme = computed(() =>
  !hasImage.value && props.theme === 'dark' ? colorSchemeClass('dark') : undefined,
)

const centred = computed(() => props.align === 'center')

/** A hero with neither copy nor artwork is not a band. */
const hasContent = computed(
  () => hasImage.value || !!props.heading || !!props.subheading,
)

const promotion = usePromotionTracking(() => props.heading || props.subheading || alt.value)
</script>

<template>
  <PageSectionHeroBannerLayout
    v-if="layout && hasContent"
    v-bind="props"
    :layout="layout"
  />
  <!-- The photograph spans the viewport, so `sizes` is the full width
       and the browser picks its `srcset` candidate by device pixels;
       the device class only chooses the crop (a phone frames it 4:5, a
       desk 12:5) and the artwork (`mobileImage`). -->
  <section
    v-else-if="hasContent"
    v-bind="promotion()"
    :class="[
      'relative isolate w-full overflow-hidden',
      hasImage ? 'bg-inverted' : 'bg-muted',
      scheme,
    ]"
  >
    <template v-if="hasImage">
      <ImgWithFallback
        v-bind="picture?.mark"
        :src="artwork"
        :alt="alt"
        :width="isMobileOrTablet ? 768 : 1536"
        :height="isMobileOrTablet ? 960 : 640"
        sizes="xs:100vw"
        class="absolute inset-0 size-full object-cover"
        fit="cover"
        densities="x1 x2"
        :loading="leadsPage ? 'eager' : 'lazy'"
        :fetchpriority="leadsPage ? 'high' : undefined"
        :preload="leadsPage"
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 bg-black"
        :style="{ opacity: overlayOpacity ?? 0.4 }"
      />
    </template>

    <template v-else-if="decor === 'orbs'">
      <div
        aria-hidden="true"
        class="
          absolute -top-24 -left-20 size-80 rounded-full bg-primary/20 blur-3xl
        "
      />
      <div
        aria-hidden="true"
        class="
          absolute -right-16 -bottom-28 size-72 rounded-full bg-secondary/20
          blur-3xl
        "
      />
    </template>
    <div
      v-else-if="decor === 'gradient'"
      aria-hidden="true"
      class="absolute inset-0 bg-linear-to-b from-primary/10 to-transparent"
    />

    <!-- `pointer-events-none` lets clicks outside the copy pass through to the
         photograph underneath (so the builder canvas picks the image part),
         while `*:pointer-events-auto` keeps the copy selectable and the buttons
         clickable. -->
    <UContainer
      :class="[
        `
          pointer-events-none relative flex flex-col gap-5 py-16
          *:pointer-events-auto
          md:py-24
          lg:py-28
        `,
        centred ? 'items-center text-center' : 'items-start text-start',
      ]"
    >
      <!-- Sentence case, as the operator typed it — the same eyebrow
           the carousel hero and every band use. -->
      <p
        v-if="eyebrow"
        :class="[
          'text-sm font-medium',
          inverted ? 'text-white/85' : 'text-accent',
        ]"
      >
        {{ eyebrow }}
      </p>

      <component
        :is="headingTag"
        v-if="heading"
        :class="[
          `
            max-w-3xl font-display text-4xl font-semibold tracking-tight
            text-balance
            md:text-5xl
            lg:text-6xl
          `,
          inverted ? 'text-white' : 'text-highlighted',
        ]"
      >
        {{ heading }}
      </component>

      <p
        v-if="subheading"
        :class="[
          `
            max-w-2xl text-base text-pretty
            md:text-lg
          `,
          inverted ? 'text-white/85' : 'text-muted',
        ]"
      >
        {{ subheading }}
      </p>

      <div
        v-if="primary || secondary"
        class="mt-2 flex flex-wrap gap-3"
        :class="centred && 'justify-center'"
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
          :class="inverted && secondary.ownLook && `
            bg-transparent text-white ring-white/40
            hover:bg-white/10
          `"
        />
      </div>

      <dl
        v-if="stats?.length"
        class="mt-4 flex flex-wrap gap-x-10 gap-y-4"
        :class="centred && 'justify-center'"
      >
        <!-- The label is the term, the figure its description — the
             same structure as `stats_strip`; `flex-col-reverse` puts
             the figure on top on screen. -->
        <div
          v-for="(stat, idx) in stats"
          :key="idx"
          v-bind="mark(stat)"
          class="flex flex-col-reverse"
          :class="centred && 'items-center'"
        >
          <dt
            :class="[
              'text-sm',
              inverted ? 'text-white/80' : 'text-muted',
            ]"
          >
            {{ stat.label }}
          </dt>
          <dd
            :class="[
              `
                font-display text-2xl font-semibold tabular-nums
                md:text-3xl
              `,
              inverted ? 'text-white' : 'text-highlighted',
            ]"
          >
            {{ stat.value }}
          </dd>
        </div>
      </dl>
    </UContainer>
  </section>
</template>
