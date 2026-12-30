<script lang="ts" setup>
/**
 * The band a section draws in its magazine look (`look: 'magazine'`, every
 * design): a wide measure, generous space and no rules against its neighbours.
 * The heading in large display type stands on the left, with the sub-line and
 * the "see all" link beside it on a desk and under it on a phone.
 *
 * "See all" is a bold underlined text link with an arrow while the merchant
 * chooses none of its colour, style, size and icon; a choice draws it as that
 * button.
 *
 * `data-band-ground` names the ground, for a band that closes the space to one
 * of the same ground above it (`closeUp`: a call to action after the band it
 * belongs to, whose own padding spaces it already). A band in a colour scheme or
 * a colour of its own (`ownColour`) names none: it only shares the name. On the
 * editor's canvas each section is in an element of its own, which the second
 * selector looks through.
 */
const props = withDefaults(defineProps<{
  surface?: BandGround
  colorScheme?: SectionColorScheme
  eyebrow?: string
  heading?: string
  subheading?: string
  /** "See all", as drawn: the section's `seeAllButton` part (`useButtonElement`). */
  button?: ButtonElement
  /** The settings those words are, for the editor's canvas. */
  texts?: BandTexts
  /** `sm` is the rhythm of bands of one ground that follow each other. */
  padding?: 'sm' | 'md'
  closeUp?: boolean
  /** The caller paints the band in a colour of the store's own. */
  ownColour?: boolean
}>(), {
  surface: 'default',
  padding: 'md',
})

defineSlots<{ default(props: object): unknown }>()

const mark = useBuilderMark()

const aside = computed(() => !!(props.subheading || props.button))

/** The band's own text link: the merchant chose neither colour, style, size nor icon, and the button leads somewhere. */
const textLink = computed(() => !!props.button?.ownLook && props.button.ownSize && !props.button.icon && !props.button.action)

/** Muted text does not read on the primary tint. */
const lineColour = computed(() => props.surface === 'primary' ? 'text-highlighted' : 'text-muted')

// Whole class strings, so Tailwind sees every one at build time.
const CLOSE_UP: Partial<Record<BandGround, string>> = {
  default: '[[data-band-ground=default]+&]:pt-0 [[data-builder-node]:has(>[data-band-ground=default])+[data-builder-node]>&]:pt-0',
  muted: '[[data-band-ground=muted]+&]:pt-0 [[data-builder-node]:has(>[data-band-ground=muted])+[data-builder-node]>&]:pt-0',
}

const named = computed(() => props.colorScheme || props.ownColour ? undefined : props.surface)
</script>

<template>
  <section
    class="w-full"
    :class="[
      colorSchemeClass(colorScheme),
      bandGroundClass(surface),
      padding === 'sm' ? 'py-[clamp(36px,4.5vw,64px)]' : `
        py-[clamp(64px,8vw,112px)]
      `,
      closeUp && named && CLOSE_UP[named],
    ]"
    :data-band-ground="named"
  >
    <div
      class="
        mx-auto flex w-full max-w-7xl flex-col px-(--band-gutter)
        [--band-gutter:--spacing(6)]
      "
      :class="padding === 'sm' ? 'gap-8' : 'gap-10'"
    >
      <div
        v-if="eyebrow || heading || aside"
        class="grid items-end gap-x-16 gap-y-6"
        :class="aside
          ? 'grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))]'
          : 'grid-cols-1'"
      >
        <div class="flex flex-col gap-3.5">
          <PageSectionEyebrow
            v-if="eyebrow"
            :data-builder-text="mark.text(texts?.eyebrow)"
            :text="eyebrow"
            :class="lineColour"
          />
          <PageSectionHeadline
            v-if="heading"
            :data-builder-text="mark.text(texts?.heading)"
            :text="heading"
          />
        </div>

        <div
          v-if="aside"
          class="flex flex-col items-start gap-4"
        >
          <p
            v-if="subheading"
            :data-builder-text="mark.text(texts?.subheading)"
            class="text-lg/relaxed text-pretty"
            :class="lineColour"
          >
            {{ subheading }}
          </p>
          <NuxtLink
            v-if="button && textLink"
            v-bind="button.mark"
            :data-builder-text="mark.text('/label')"
            :to="button.to"
            class="
              inline-flex min-h-11 max-w-full items-center gap-2.5 text-base
              font-bold wrap-anywhere text-highlighted underline
              underline-offset-4
              hover:decoration-2
              focus-visible:outline-3 focus-visible:outline-offset-3
            "
          >
            {{ button.label }}
            <UIcon
              name="i-lucide:arrow-right"
              class="size-4.5 shrink-0"
            />
          </NuxtLink>
          <PageSectionButton
            v-else-if="button"
            :button="button"
            :trailing-icon="button.arrow ? 'i-lucide:arrow-right' : undefined"
            class="min-h-11"
          />
        </div>
      </div>

      <slot />
    </div>
  </section>
</template>
