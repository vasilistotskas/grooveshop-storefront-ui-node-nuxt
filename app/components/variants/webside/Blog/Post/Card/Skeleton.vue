<script lang="ts" setup>
/**
 * What a list shows while its posts load: a block the size of the card that
 * will take its place. Webside draws two cards (`Mobile` on a phone or tablet,
 * `Desktop` otherwise, chosen by the same `useDevice()` check as the lists
 * make), so the block is two shapes too, and each is the card's own: its
 * picture's ratio, and for the desktop card the rows below the picture
 * (`Desktop.vue`: the title's `h-20`, the row of buttons' `pt-5` and
 * `min-h-13`, the gaps and the padding), so no list needs a height of its own
 * (`test/unit/source-rules/card-skeleton-parity.spec.ts`).
 */
const { isMobileOrTablet } = useDevice()

const ratio = ({ width, height }: { width: number, height: number }) => `${width} / ${height}`
</script>

<template>
  <USkeleton
    v-if="isMobileOrTablet"
    class="w-full rounded-lg"
    :style="{ aspectRatio: ratio(WEBSIDE_PHONE_CARD_PICTURE), maxWidth: `${WEBSIDE_PHONE_CARD_PICTURE.width}px` }"
  />
  <!-- One block, so one `role="alert"` for a screen reader: the card's rows
       are only the room it takes. -->
  <USkeleton
    v-else
    class="container grid w-full gap-6 rounded-lg p-0!"
  >
    <div :style="{ aspectRatio: ratio(WEBSIDE_DESKTOP_CARD_PICTURE) }" />
    <div class="grid gap-2 p-4">
      <div class="h-20" />
      <!-- The row of buttons, as tall as the card keeps it whether its post
           has counts or not. -->
      <div class="box-content min-h-13 pt-5" />
    </div>
  </USkeleton>
</template>
