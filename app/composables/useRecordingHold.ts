/**
 * What a page says while it shows something the store has promised not to read
 * (the answers of a post's quiz), or once a consent was taken back
 * (`setupConsentWithdrawal`): nothing on it is recorded. Microsoft Clarity
 * follows `held` (`setupClarityConsent`), so the page needs to know nothing of
 * the trackers.
 *
 * The hold is for the whole page, not for the part's own component: a part that
 * hydrates late is drawn, and can be pressed, before its code runs.
 */
export const useRecordingHold = () => useHold('recording')
