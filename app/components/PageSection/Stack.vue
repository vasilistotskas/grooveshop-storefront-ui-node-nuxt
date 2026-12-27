<script lang="ts" setup>
/** The store's sections one under the other inside a page's own markup: above or below its working part, or inside an article's text. */
defineProps<{ sections: readonly BuilderSection[], placement: PageSectionPlacement }>()
</script>

<template>
  <div
    class="
      grid grid-cols-1 gap-6
      md:gap-10
    "
  >
    <PageSectionRenderer
      v-for="(section, position) in sections"
      :key="section.id"
      :section="section"
      :position="position"
      :placement="placement"
    />
  </div>
</template>
