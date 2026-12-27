/**
 * Makes `run(argument)` the first script of the page the server draws, before
 * every other of its head whatever registers it, so it is there before the app
 * is. It travels as its own source: it uses nothing from outside itself, and
 * reaches the page through `globalThis` alone, since Nuxt's server build writes
 * `undefined` for a bare `window`, `document`, `navigator` or `location`.
 */
export function useFirstScript<Argument>(run: (argument: Argument) => void, argument: Argument): void {
  if (!import.meta.server) return
  useHead({ script: [{ innerHTML: `(${run.toString()})(${JSON.stringify(argument)})`, tagPriority: -1000 }] })
}
