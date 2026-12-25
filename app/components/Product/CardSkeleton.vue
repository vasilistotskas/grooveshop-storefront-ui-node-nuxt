<script lang="ts" setup>
/**
 * The product card before its data arrives.
 *
 * As tall as the card it stands in for, so the grid does not reflow and the
 * page links under it stay where they are: the same sunken photograph tile,
 * and the card's own rows under it. A row is one line (`1lh`) of the card's
 * text size, with a bar in it. A name takes one line of a wide card, two of a
 * phone's; the rating and the phone's buy button are there where the store
 * has them.
 */
defineProps({
  as: { type: String, required: false, default: 'li' },
})

const productReviewsEnabled = useStoreFeature('productReviews')
const cartEnabled = useStoreFeature('cart')
</script>

<template>
  <component
    :is="as"
    class="
      flex w-full max-w-full min-w-0 flex-col gap-2.5
      sm:gap-3.5
    "
  >
    <div class="aspect-[4/3.4] overflow-hidden rounded-[0.875rem] bg-elevated">
      <USkeleton class="size-full rounded-none" />
    </div>

    <div class="flex flex-col gap-1 px-0.5">
      <div class="flex h-lh items-center text-[0.6875rem]">
        <USkeleton class="h-3 w-14" />
      </div>
      <div
        class="
          text-sm/[1.35]
          sm:text-[0.9375rem]
        "
      >
        <div class="flex h-lh items-center">
          <USkeleton class="h-3.5 w-full" />
        </div>
        <div
          class="
            flex h-lh items-center
            sm:hidden
          "
        >
          <USkeleton class="h-3.5 w-2/3" />
        </div>
      </div>
      <div
        v-if="productReviewsEnabled"
        class="flex h-lh items-center text-[0.8125rem]"
      >
        <USkeleton class="h-3.5 w-24" />
      </div>
      <div
        class="
          mt-0.5 flex items-center text-base
          sm:min-h-0 sm:text-lg
        "
        :class="cartEnabled && 'min-h-11'"
      >
        <div class="flex h-lh items-center">
          <USkeleton class="h-5 w-20" />
        </div>
      </div>
    </div>
  </component>
</template>
