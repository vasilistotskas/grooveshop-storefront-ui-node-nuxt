<script lang="ts" setup>
/**
 * A page inside the frame its design has for pages of its kind (the checkout's,
 * the account's, the sign-in's), or on its own (the order confirmation), and
 * below it the store's sections of `template`. The page is drawn as it is and
 * knows nothing of them. They stay as the visitor goes from one page of a
 * template to the next.
 */
defineProps<{
  template: FramedPageType
  /** The page has the window's width and no column of its own: so have its sections (`Storefront/SectionBands`). */
  bands?: boolean
  /** The page is not there yet: its sections wait for it, in the place kept for them. */
  awaited?: boolean
}>()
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
    :bands="bands"
    :awaited="awaited"
  />
</template>
