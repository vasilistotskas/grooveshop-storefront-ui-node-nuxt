<script lang="ts" setup>
import type { NuxtTime } from '#components'
import { SHOP_TIME_ZONE } from '~~/shared/constants/shopTime'

/**
 * A `<time>` in the shop's time zone, wherever the visitor is: `NuxtTime`,
 * which without a zone rewrites the server's text in the visitor's own. Takes
 * what `NuxtTime` takes, except the zone; `useShopDate` is the same for a
 * script.
 */
defineOptions({ inheritAttrs: false })

const time = useAttrs() as unknown as InstanceType<typeof NuxtTime>['$props']
</script>

<template>
  <NuxtTime
    v-bind="time"
    :time-zone="SHOP_TIME_ZONE"
  />
</template>
