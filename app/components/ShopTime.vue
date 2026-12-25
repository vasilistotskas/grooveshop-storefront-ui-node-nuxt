<script lang="ts">
import type { FunctionalComponent } from 'vue'
import { NuxtTime } from '#components'
import { SHOP_TIME_ZONE } from '~~/shared/constants/shopTime'

/**
 * A `<time>` in the shop's time zone, wherever the visitor is: `NuxtTime`,
 * which without a zone rewrites the server's text in the visitor's own. Takes
 * what `NuxtTime` takes, except the zone, and is checked as it is: without a
 * date it would write today's. `useShopDate` is the same for a script.
 */
const ShopTime: FunctionalComponent<Omit<InstanceType<typeof NuxtTime>['$props'], 'timeZone'>> = time =>
  h(NuxtTime, { ...time, timeZone: SHOP_TIME_ZONE })
// It declares no props, so everything given is in `time` and goes on whole.
ShopTime.inheritAttrs = false

export default ShopTime
</script>
