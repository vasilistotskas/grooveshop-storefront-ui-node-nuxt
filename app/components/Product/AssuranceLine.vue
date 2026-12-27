<script lang="ts" setup>
/**
 * One line of the product page's assurances. Its shipping line is told to
 * everyone by the server and to a shopper with a cart in the cart's own words,
 * once the browser has it: with `room`, the line is as tall from the first
 * paint as the tallest of the two, so nothing under it moves. The two are drawn
 * by CSS and unseen, so neither a reader nor a search engine meets them.
 */
defineProps<{
  text: string
  room?: ShippingLineRoom
}>()
</script>

<template>
  <span
    v-if="room"
    :data-standing="room.standing"
    :data-cart="room.cart"
    class="
      grid
      before:invisible before:col-start-1 before:row-start-1
      before:content-[attr(data-standing)]
      after:invisible after:col-start-1 after:row-start-1
      after:content-[attr(data-cart)]
    "
  ><span class="col-start-1 row-start-1">{{ text }}</span></span>
  <span v-else>{{ text }}</span>
</template>
