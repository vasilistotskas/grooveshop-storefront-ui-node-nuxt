<script lang="ts" setup>
/**
 * One ask, alone on a band.
 *
 * A STATEMENT: the heading and its one line on the left, the action
 * on the right, the way a band's own heading row is laid out — not a
 * centred stack. The previous rendering stacked `UPageCTA`'s own
 * vertical padding (its `sm:py-24` survives a `p-0` override, because
 * an unprefixed class does not replace a breakpointed one) inside the
 * band's, and drew 480px for a heading, a line and a button.
 *
 * `surface` is how a page separates this band from the one above it.
 * `backgroundColor` is the operator's own hex and overrides the
 * surface — and, because a hex says nothing about the text on top of
 * it, the copy takes whichever colour clears AA on it, in both colour
 * modes. A dark navy with the page's ordinary heading colour on it is
 * unreadable, and so is white on a mid-tone terracotta.
 *
 * The button is the `primaryButton` part (`useButtonElement`): the accent's
 * large solid button, or white on a dark hex, while the merchant chooses
 * neither its colour nor its style.
 *
 * In the magazine look (`look: 'magazine'`) the same parts stand in a dashed box
 * on `PageSection/BandMagazine`, which closes the space to a band of its own
 * ground above it: the box then ends that band's page instead of opening one.
 */
const props = defineProps<{
  heading?: string
  description?: string
  primaryButton?: ButtonElementProps
  /** The `element_group` part: the elements a merchant added, under the copy. */
  extras?: ElementGroupProps
  backgroundColor?: string
  surface?: 'default' | 'muted'
  look?: 'magazine'
}>()

const buttonElement = useButtonElement()
const groupElements = useElementGroup()

/** Whether the slot holds an element that draws something: the band is for it alone otherwise. */
const hasExtras = computed(() => groupElements(props.extras).length > 0)

/**
 * The copy's colour on the operator's `#RRGGBB` (the only shape the
 * props schema admits), set on the band so the heading and its line
 * inherit it. The page's own text colours flip with the colour mode;
 * the operator's hex does not, so neither may the copy on it.
 */
const copyColor = computed(() =>
  props.backgroundColor ? readableTextOn(props.backgroundColor) : undefined,
)

/** Copy lighter than the band means a dark band, which takes a white button. */
const isDarkBackground = computed(() =>
  !!props.backgroundColor
  && !!copyColor.value
  && relativeLuminance(copyColor.value) > relativeLuminance(props.backgroundColor),
)

/**
 * The slot's elements follow the colour mode of the page, and the operator's hex does not: on a hex band they are held in the scheme of the band itself
 * (the copy's own rule, `isDarkBackground`), so a badge or a notice is drawn for the ground it sits on.
 */
const extrasScheme = computed(() => (props.backgroundColor ? colorSchemeClass(isDarkBackground.value ? 'dark' : 'light') : undefined))

const button = computed(() => buttonElement(props.primaryButton, {
  color: isDarkBackground.value ? 'neutral' : 'secondary',
  variant: 'solid',
  size: 'xl',
}))

const promotion = usePromotionTracking(() => props.heading || props.description)

const drawn = computed(() => !!(props.heading || props.description || button.value || hasExtras.value))

/** The operator's hex on the band, and the copy's colour on it. */
const bandStyle = computed(() => props.backgroundColor ? { backgroundColor: props.backgroundColor, color: copyColor.value } : undefined)
</script>

<template>
  <PageSectionBandMagazine
    v-if="look === 'magazine' && drawn"
    v-bind="promotion()"
    :surface="surface"
    close-up
    :own-colour="!!backgroundColor"
    :style="bandStyle"
  >
    <div
      class="
        grid items-center gap-x-14 gap-y-7 rounded-[32px] border-2 border-dashed
        border-current p-[clamp(28px,4vw,56px)]
      "
      :class="button
        ? 'grid-cols-[repeat(auto-fit,minmax(min(360px,100%),1fr))]'
        : 'grid-cols-1'"
    >
      <div class="flex min-w-0 flex-col gap-3">
        <h2
          v-if="heading"
          class="
            font-display text-[clamp(30px,3vw,44px)] leading-[1.08]
            font-extrabold text-balance wrap-break-word
          "
          :class="!backgroundColor && 'text-highlighted'"
        >
          {{ heading }}
        </h2>
        <p
          v-if="description"
          class="text-lg/relaxed text-pretty"
          :class="!backgroundColor && 'text-muted'"
        >
          {{ description }}
        </p>
        <PageSectionElementGroup
          :group="extras"
          :class="extrasScheme"
        />
      </div>

      <UButton
        v-if="button"
        v-bind="button.mark"
        :to="button.to"
        :label="button.label"
        :color="button.color"
        :variant="button.variant"
        :size="button.size"
        :icon="button.icon"
        :trailing-icon="button.ownLook ? 'i-lucide:arrow-right' : undefined"
        class="justify-self-start"
        :class="button.ownLook && (isDarkBackground ? `
          bg-white text-neutral-950
          hover:bg-white/90
        ` : BAND_ACCENT_BUTTON)"
      />
    </div>
  </PageSectionBandMagazine>
  <PageSectionBand
    v-else-if="drawn"
    v-bind="promotion()"
    :surface="surface"
    :style="bandStyle"
  >
    <template #header>
      <div
        class="
          flex flex-col gap-5
          md:flex-row md:items-center md:justify-between md:gap-10
        "
      >
        <div class="flex max-w-2xl flex-col gap-2">
          <h2
            v-if="heading"
            :class="[
              `
                font-display text-2xl font-semibold tracking-tight text-balance
                md:text-3xl
              `,
              !backgroundColor && 'text-highlighted',
            ]"
          >
            {{ heading }}
          </h2>
          <p
            v-if="description"
            :class="[
              `
                text-base text-pretty
                md:text-lg
              `,
              !backgroundColor && 'text-muted',
            ]"
          >
            {{ description }}
          </p>
          <PageSectionElementGroup
            :group="extras"
            class="mt-2"
            :class="extrasScheme"
          />
        </div>

        <UButton
          v-if="button"
          v-bind="button.mark"
          :to="button.to"
          :label="button.label"
          :color="button.color"
          :variant="button.variant"
          :size="button.size"
          :icon="button.icon"
          class="
            shrink-0 self-start
            md:self-auto
          "
          :class="isDarkBackground && button.ownLook && `
            bg-white text-neutral-950
            hover:bg-white/90
          `"
        />
      </div>
    </template>
  </PageSectionBand>
</template>
