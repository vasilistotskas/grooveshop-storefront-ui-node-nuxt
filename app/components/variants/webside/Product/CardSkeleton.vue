<script lang="ts" setup>
/**
 * webside's product card before its data arrives, as tall as the card, so the
 * grid does not reflow and the page links under it stay where they are: the
 * card's own frame, square photograph and rows, and its narrow form on a
 * phone. A row of text is one line (`1lh`) of the card's text size, with a
 * bar in it.
 */
const cartEnabled = useStoreFeature('cart')
</script>

<template>
  <li
    class="
      relative w-full max-w-full
      max-sm:@container/card
    "
  >
    <div
      class="
        flex size-full flex-col gap-3 rounded-lg border border-neutral-200
        bg-white px-2.5 pt-2.5 pb-3.5
        @max-3xs/card:gap-2 @max-3xs/card:rounded-none @max-3xs/card:border-0
        @max-3xs/card:bg-transparent @max-3xs/card:p-0
        dark:border-neutral-800 dark:bg-neutral-900
        @max-3xs/card:dark:bg-transparent
      "
    >
      <USkeleton
        class="
          aspect-square rounded-md
          @max-3xs/card:rounded-lg
        "
      />

      <div
        class="
          flex-1 px-1 text-base/[1.35]
          @max-3xs/card:px-0 @max-3xs/card:text-sm/[1.3]
        "
      >
        <div class="flex h-lh items-center">
          <USkeleton class="h-3.5 w-full" />
        </div>
        <div class="flex h-lh items-center">
          <USkeleton class="h-3.5 w-3/4" />
        </div>
      </div>

      <div
        class="
          flex items-center justify-between gap-x-2.5 px-1 text-xl
          @max-3xs/card:px-0 @max-3xs/card:text-[1.0625rem]
        "
        :class="cartEnabled && 'min-h-11'"
      >
        <div class="flex h-lh items-center">
          <USkeleton class="h-5 w-20" />
        </div>
        <USkeleton
          v-if="cartEnabled"
          class="size-11 rounded-md"
        />
      </div>
    </div>
  </li>
</template>
