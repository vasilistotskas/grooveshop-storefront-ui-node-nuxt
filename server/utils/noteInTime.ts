/**
 * How long a request waits for a small note in the `cache` storage: Redis
 * answers one in about a millisecond. A Redis that hangs or is gone kept a
 * sign-out waiting for 16 seconds and more.
 */
export const NOTE_LIMIT_MS = 500

/** `note`, a read or a write of the storage, or an error once it takes too long: the caller goes on without it. */
export function noteInTime<T>(note: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const tooLate = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`The storage did not answer in ${NOTE_LIMIT_MS} ms`)), NOTE_LIMIT_MS)
  })
  return Promise.race([note, tooLate]).finally(() => clearTimeout(timer))
}
