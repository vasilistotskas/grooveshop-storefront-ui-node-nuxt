/** How often one kind of a failure that every request meets again is logged: one line tells of an outage, one a request buries the log. */
const LOG_EVERY_MS = 60_000

const loggedAt = new Map<string, number>()

/**
 * Which fault a failure is, so that one does not hide behind another: what Redis itself refused by the first word of its
 * answer (`LOADING`, `OOM`, `READONLY`), a connection's by its `code` (`ECONNREFUSED`, `ETIMEDOUT`), else its class.
 */
function faultOf(error: unknown): string {
  const { name, message, code } = (error instanceof Error ? error : new Error(String(error))) as Error & { code?: string }
  return name === 'ReplyError' ? message.split(' ', 1)[0]! : code ?? name
}

/** `log[level](line)`, at most once a minute in this process for each `kind` of line and fault of `error`. */
const repeating = (level: 'warn' | 'error') => (kind: string, error: unknown, line: Record<string, unknown>): void => {
  const key = `${kind}:${faultOf(error)}`
  const now = Date.now()
  if (now - (loggedAt.get(key) ?? -Infinity) < LOG_EVERY_MS) return
  loggedAt.set(key, now)
  log[level](line)
}

export const warnRepeating = repeating('warn')
export const errorRepeating = repeating('error')
