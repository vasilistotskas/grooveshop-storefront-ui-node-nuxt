import type { RequestEvent } from 'nuxt/server'

import { QUERY_LOADERS, RECORD_LOADERS } from './loaders'
import type { LoaderContext } from './loaders'

/**
 * Runs the reads of a plan: every kind's ids in one call (a few, past
 * Django's page size) and each distinct list once, all at the same time. A
 * read that fails is logged and answered `failed`, which `applyData` keeps
 * apart from an absence: one rail's outage never hides the rest of the page,
 * and is never taken for "nothing to show". `readFailed` says that one did: a
 * list left out because the page has too many is not a failure of the moment.
 *
 * A kind or list whose store feature is off (`DATA_FEATURES`) is not read:
 * Django refuses it for that store. Its records are absent and its lists
 * empty, so a setting resolves as a record that is gone.
 */
export async function readData(context: LoaderContext, plan: DataPlan, featureOn: (feature: StoreFeatureName) => boolean): Promise<DataResolution & { readFailed: boolean }> {
  let readFailed = false
  const served = (kind: keyof typeof DATA_FEATURES) => {
    const feature = DATA_FEATURES[kind]
    return feature === null || featureOn(feature)
  }
  // Every read starts at once: the records of each kind and each list wait on nobody.
  const reading = Promise.all(DATA_RECORD_KINDS.map(async (kind): Promise<[DataRecordKind, ReadonlyMap<number, unknown> | 'failed']> => {
    const ids = plan.ids[kind]
    if (ids.length === 0 || !served(kind)) return [kind, new Map()]
    try {
      const found = await RECORD_LOADERS[kind](context, ids)
      return [kind, new Map(found.map(record => [record.id, record]))]
    }
    catch (error) {
      readFailed = true
      logFailedRead({ kind, ids: ids.length }, error)
      return [kind, 'failed']
    }
  }))
  // A document may read only so many lists (Django holds a document to it on
  // save, but a stored one is never trusted): the rest are not read, and say so.
  const demands = [...plan.queries.values()]
  if (demands.length > DATA_LIMITS.maxQueriesPerDocument) {
    log.warn({ tag: 'builder-data', message: 'too many lists, the rest are not read', lists: demands.length, max: DATA_LIMITS.maxQueriesPerDocument })
  }
  const listing = Promise.all(demands.map(async ({ key, source, descriptor }, index): Promise<[string, QueryAnswer<unknown> | 'failed']> => {
    if (index >= DATA_LIMITS.maxQueriesPerDocument) return [key, 'failed']
    if (!served(source)) return [key, { items: [], total: 0 }]
    try {
      return [key, await QUERY_LOADERS[source](context, descriptor)]
    }
    catch (error) {
      readFailed = true
      logFailedRead({ source }, error)
      return [key, 'failed']
    }
  }))
  const [records, queries] = await Promise.all([reading, listing])
  return {
    records: Object.fromEntries(records) as DataResolution['records'],
    queries: new Map(queries),
    readFailed,
  }
}

function logFailedRead(what: Record<string, unknown>, error: unknown): void {
  log.warn({
    tag: 'builder-data',
    message: 'read failed',
    ...what,
    status: (error as { status?: number })?.status,
  })
}

/**
 * A document with its data settings read and applied: what a page's
 * components receive. The published page, the editor's preview and a share
 * link all go through this one function, so a preview draws what a release
 * will. `keepHidden` is the editor canvas, which keeps a node the page would
 * leave out so the merchant sees why it is empty.
 *
 * A document without data settings costs a walk and nothing else.
 */
export async function resolveBuilderData(
  event: RequestEvent,
  stored: BuilderDocument,
  { keepHidden = false, staffHeaders, shareToken }: BuilderReadOptions = {},
): Promise<{ document: BuilderDocument, issues: DataIssue[], readFailed: boolean }> {
  const featureOn = storeFeatureOf(event)
  const document = withoutRefusedActions(stored, builderBlocks, kind => actionAvailable(kind, featureOn))
  const sites = dataSites(document, builderBlocks)
  if (sites.length === 0) return { document, issues: [], readFailed: false }
  const { readFailed, ...resolution } = await readData({ tenantHost: requestTenantHost(event), locale: requestLocale(event), builderEpoch: await builderEpochOf(event) ?? '', ...(staffHeaders && { staffHeaders }), ...(shareToken && { shareToken }) }, planData(sites), featureOn)
  return { ...applyData(document, builderBlocks, resolution, { keepHidden }), readFailed }
}
