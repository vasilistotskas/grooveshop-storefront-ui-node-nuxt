<script lang="ts" setup>
/** The measure webside's product page keeps, for each of its sections. */
defineSlots<{
  default(props: object): unknown
}>()
</script>

<template>
  <UContainer>
    <div
      class="
        mx-auto max-w-7xl
        sm:px-6
        lg:px-8
      "
    >
      <slot />
    </div>
  </UContainer>
</template>
