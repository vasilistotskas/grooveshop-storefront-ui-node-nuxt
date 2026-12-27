<script lang="ts" setup>
/**
 * The page of the account the customer is on, inside the account's frame
 * (`Chrome/AccountShell`, each design's): the overview has a template of its own
 * (`account`), every other page the one they share (`account-page`).
 */
defineSlots<{ default: (props: object) => unknown }>()

const onOverview = useOnAccountOverview()
</script>

<template>
  <StorefrontFramedPage :template="onOverview ? 'account' : 'account-page'">
    <slot />
  </StorefrontFramedPage>
</template>
