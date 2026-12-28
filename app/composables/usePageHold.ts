/**
 * What a page says while something on it would be lost, or done twice, if the page
 * were loaded again: an order on its way or not yet answered, a payment, a
 * statement being sent, work not saved. Whatever loads a page again by itself asks
 * `held` first: a lost script or a newer build (`plugins/chunk-reload.client.ts`),
 * and a consent taken back (`setupConsentWithdrawal`). Another account taking
 * the tab is the exception (`plugins/auth.ts`).
 *
 * What somebody typed is looked after without it (`typedHere`): this is for what
 * no field shows, a signed-in shopper's order from a saved address for example.
 */
export const usePageHold = () => useHold('page')
