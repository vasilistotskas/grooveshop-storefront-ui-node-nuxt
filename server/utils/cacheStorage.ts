/**
 * How many keys the cache mount handles in one step: what a Redis `SCAN`
 * is asked for (the driver's `scanCount`; Redis answers 10 a step without
 * one, about 150 round trips for this cache's keyspace) and how many keys a
 * sweep or a purge removes at a time.
 */
export const CACHE_KEY_BATCH = 500
