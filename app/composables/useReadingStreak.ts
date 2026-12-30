/** What this tab has told the store: for which account, and for which of the shop's days. */
interface ReportedReading {
  account?: number
  day?: string
  /** Django said this visit earns nothing: an unverified address, or the reward switched off. */
  refused: boolean
}

/**
 * Counts an article the shopper has read for the store's daily reading reward.
 *
 * Only for a signed-in customer of a store that gives points for it, and only
 * from their browser: the session is the one there is when the article has been
 * read, never what a cached page was drawn with. Once for each of the shop's
 * days in a tab. A refusal (403, 404) ends it for this visit; any other
 * failure is tried again with the next article. The reader is told nothing:
 * the loyalty page shows the streak.
 *
 * Call it in a setup, before the first `await`; `report` when an article has
 * been read.
 */
export function useReadingStreak() {
  const { loggedIn, user } = useUserSession()
  // Asks nothing of a store without the loyalty feature.
  const { reportReadingDay } = useLoyalty()
  const settings = useLoyaltySettings()
  // The editor's preview and a share link are no reader's visit.
  const builderSurface = useBuilderSurface()
  const reported = useState<ReportedReading>('reading-streak', () => ({ refused: false }))

  async function report(): Promise<void> {
    if (import.meta.server || builderSurface) return
    const account = user.value?.id
    if (!loggedIn.value || account === undefined) return
    if (!settings.value?.streakPoints) return

    const day = shopDay(Date.now())
    const before = reported.value.account === account ? reported.value : { account, refused: false }
    if (before.refused || before.day === day) return
    // Noted before it is sent, so a second article read meanwhile sends nothing.
    reported.value = { ...before, day }
    try {
      await reportReadingDay()
    }
    catch (error) {
      const status = statusOf(error)
      // Another account may be reading by now: its note stays.
      if (reported.value.account === account) {
        reported.value = status === 403 || status === 404
          ? { account, day, refused: true }
          : { account, refused: false }
      }
      log.warn({ action: 'loyalty:readingStreak', status, error })
    }
  }

  return { report }
}
