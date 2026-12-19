<script lang="ts" setup>
/**
 * What a list shows while its posts load: a block the size of the card that
 * will take its place. Webside draws two cards (`Mobile` on a phone or tablet,
 * `Desktop` otherwise, chosen by the same `useDevice()` check as the lists
 * make), so the block is two shapes too. The phone one is the card's own
 * picture ratio, so it is the card's height at every width. The desktop card
 * has no fixed shape, its height is the caller's (`desktopClass`).
 */
defineProps({
  desktopClass: { type: String, required: true },
})

const { isMobileOrTablet } = useDevice()
</script>

<template>
  <USkeleton
    v-if="isMobileOrTablet"
    class="w-full rounded-lg"
    :style="{ aspectRatio: `${WEBSIDE_PHONE_CARD_PICTURE.width} / ${WEBSIDE_PHONE_CARD_PICTURE.height}` }"
  />
  <USkeleton
    v-else
    class="w-full rounded-lg"
    :class="desktopClass"
  />
</template>
