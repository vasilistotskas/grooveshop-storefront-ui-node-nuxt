<script lang="ts" setup>
/**
 * The cart drawer, for every design: the layout mounts this once, and any
 * cart control (a design's header button, the tab bar's Cart, an add to
 * cart) opens the drawer through `useCartDrawer().show()`.
 *
 * The drawer itself is loaded the first time something opens it and stays
 * mounted after, so a page nobody opens a cart on never loads it.
 */
const cartEnabled = useStoreFeature('cart')
const { open, ready } = useCartDrawer()
const requested = ref(open.value)
watch(open, (isOpen) => {
  if (isOpen) requested.value = true
})

// The cart controls switch from links to the drawer once it can open.
onMounted(() => {
  ready.value = true
})
onBeforeUnmount(() => {
  ready.value = false
})
</script>

<template>
  <LazyCartDrawer v-if="cartEnabled && requested" />
</template>
