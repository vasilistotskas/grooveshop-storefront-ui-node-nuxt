<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * The tenant's one link: an ink pill, an outlined pill, an apricot
 * pill, the bold underlined text link with an arrow, or a plain link
 * that takes the colour of the text around it (the ribbon's names, on
 * ink).
 *
 * Shared by the section bands rather than written ten times, so the
 * touch target and the focus ring are decided once. The destination is
 * resolved by its caller, once: a link the store wrote through `useLinkTo`
 * (a path gets the locale prefix, an `https:` URL is left alone), a page of
 * the store through `localePath`, a part's button as `useButtonElement` gave
 * it. The ink pill is `--fy-text` on `--fy-ground`, which is ink on paper in
 * light mode and paper on ink in dark.
 */
withDefaults(defineProps<{
  /** Where it goes, already resolved: in the page's language, or someone else's `https:` URL as it is. */
  to: string
  look?: 'ink' | 'outline' | 'apricot' | 'text' | 'plain'
  arrow?: boolean
}>(), {
  look: 'text',
  arrow: false,
})

const LOOKS = {
  ink: `
    min-h-[54px] rounded-full bg-(--fy-text) px-[26px] text-[16.5px]
    font-semibold text-(--fy-ground)
    focus-visible:outline-(--fy-focus)
  `,
  outline: `
    min-h-[54px] rounded-full border-2 border-(--fy-text) px-[26px]
    text-[16.5px] font-semibold text-(--fy-text)
    focus-visible:outline-(--fy-focus)
  `,
  apricot: `
    min-h-[54px] rounded-full bg-(--fy-accent) px-[26px] text-[16.5px]
    font-bold text-(--fy-on-accent)
    focus-visible:outline-(--fy-focus)
  `,
  text: `
    min-h-11 text-base font-bold text-(--fy-text) underline
    underline-offset-4
    hover:text-(--fy-eyebrow)
    focus-visible:outline-(--fy-focus)
  `,
  plain: `
    min-h-11 underline-offset-4
    hover:underline
    focus-visible:outline-(--fy-accent)
  `,
} as const
</script>

<template>
  <NuxtLink
    :to="to"
    class="
      inline-flex items-center gap-2.5
      focus-visible:outline-3 focus-visible:outline-offset-3
    "
    :class="LOOKS[look]"
  >
    <slot />
    <UIcon
      v-if="arrow"
      name="i-lucide:arrow-right"
      class="size-[18px] shrink-0"
      aria-hidden="true"
    />
  </NuxtLink>
</template>
