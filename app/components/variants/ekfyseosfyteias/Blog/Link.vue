<script lang="ts" setup>
import '~/assets/css/tenants/ekfyseosfyteias.css'

/**
 * The one link of this design's blog pages: an ink pill, or the bold underlined
 * text link, with an arrow where asked. Its destination arrives resolved by the
 * caller. The ink pill is `--fy-text` on `--fy-ground`, which is ink on paper in
 * light mode and paper on ink in dark.
 */
withDefaults(defineProps<{
  /** Where it goes, already resolved in the page's language. */
  to: string
  look?: 'ink' | 'text'
  arrow?: boolean
}>(), {
  look: 'text',
  arrow: false,
})

const LOOKS = {
  ink: `
    min-h-[54px] rounded-full bg-(--fy-text) px-[26px] text-[16.5px]
    font-semibold text-(--fy-ground)
  `,
  text: `
    min-h-11 text-base font-bold text-(--fy-text) underline
    underline-offset-4
    hover:text-(--fy-eyebrow)
  `,
} as const
</script>

<template>
  <NuxtLink
    :to="to"
    class="
      inline-flex items-center gap-2.5
      focus-visible:outline-3 focus-visible:outline-offset-3
      focus-visible:outline-(--fy-focus)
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
