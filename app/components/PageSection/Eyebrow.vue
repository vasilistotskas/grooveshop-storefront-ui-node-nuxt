<script lang="ts" setup>
/** The small line above a heading in the magazine look: capitals set wide, in the colour of the text around it. */
defineProps<{ text: string }>()
</script>

<template>
  <p class="text-[13px] font-bold tracking-[0.16em] uppercase">
    {{ text }}
  </p>
</template>
