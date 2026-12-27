<script lang="ts" setup>
/**
 * The page of the sign-in or the sign-up the visitor is on, inside the frame
 * each design has for them (`layouts/auth-split.vue`, `layouts/auth.vue`,
 * `Chrome/AuthFrame`): the pages that make an account share one template
 * (`sign-up`), every other one, to confirm it is the shopper included, the other
 * (`sign-in`).
 */
defineSlots<{ default: (props: object) => unknown }>()

const { $routeBaseName } = useNuxtApp()
const route = useRoute()
const signsUp = computed(() => isSignUpRoute(String($routeBaseName(route))))
</script>

<template>
  <StorefrontFramedPage :template="signsUp ? 'sign-up' : 'sign-in'">
    <slot />
  </StorefrontFramedPage>
</template>
