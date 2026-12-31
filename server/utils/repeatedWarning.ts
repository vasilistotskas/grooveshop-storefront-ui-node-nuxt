/** How often one kind of a failure that every request meets again is logged: one line tells of an outage, one a request buries the log. */
const WARN_EVERY_MS = 60_000

const warnedAt = new Map<string, number>()

/** `log.warn(line)`, at most once a minute for each `kind` in this process. */
export function warnRepeating(kind: string, line: Record<string, unknown>): void {
  const now = Date.now()
  if (now - (warnedAt.get(kind) ?? -Infinity) < WARN_EVERY_MS) return
  warnedAt.set(kind, now)
  log.warn(line)
}
