import type { z } from 'zod'

import type { ShippingPolicyEntry } from '../openapi/types.gen'
import type { zRegion } from '../openapi/zod.gen'

/**
 * One row of the store's shipping policy as `GET /api/shipping/policy`
 * answers it (`server/api/shipping/policy.get.ts`): Django's row, plus the
 * `Region` records its `regionCodes` name, in that order, so a page can say
 * in its own language which regions a regional price applies to. A row
 * whose `regionCodes` is empty applies to the whole country and has no
 * regions. The regions are as the schema parses them: the region endpoint
 * marks fields read-only, which the hand-shaped `Region` type does not.
 *
 * `excludedRegions` are the records of its `excludedRegionCodes`.
 *
 * `homeReachesEveryRegion` is true on the rows of a country whose
 * home-delivery region zones together name every one of its regions.
 */
export type ShippingPolicyRow = ShippingPolicyEntry & {
  regions: z.output<typeof zRegion>[]
  excludedRegions: z.output<typeof zRegion>[]
  homeReachesEveryRegion: boolean
}
