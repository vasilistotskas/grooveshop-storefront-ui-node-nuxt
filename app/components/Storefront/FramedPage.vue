<script lang="ts" setup>
/**
 * A page inside the frame its design has for pages of its kind (the account's,
 * the sign-in's), and below it the store's sections of `template`. The page is
 * drawn as it is and knows nothing of them. They stay as the visitor goes from
 * one page of a template to the next.
 */
defineProps<{ template: FramedPageType }>()
defineSlots<{ default: (props: object) => unknown }>()

/** The page stands for the anchor, which the editor's canvas marks. */
const below = useTemplateRef<{ anchor: BuilderSection }>('below')
</script>

<template>
  <PageSectionAnchorMark :section="below?.anchor">
    <slot />
  </PageSectionAnchorMark>
  <StorefrontFrameSections
    :key="template"
    ref="below"
    :page-type="template"
  />
</template>
