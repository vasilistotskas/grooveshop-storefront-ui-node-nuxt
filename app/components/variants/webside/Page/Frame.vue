<script lang="ts" setup>
/** webside's frame of a page made of sections: the breadcrumb, then its sections in webside's shell. */
defineProps<{ sections: BuilderSection[] }>()
</script>

<template>
  <WebsidePageSectionsShell :sections="sections">
    <template #title>
      <WebsidePageBreadcrumb />
    </template>
  </WebsidePageSectionsShell>
</template>
