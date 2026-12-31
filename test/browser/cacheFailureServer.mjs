// Loaded before the built server (`startStorefront({ preload })`) by `cacheFailure.spec.ts`.

// A production server keeps one `info` event in ten: every draw is under the rate here.
Math.random = () => 0

// Each SIGUSR2 is a day later on the server's clock, so what it has cached is stale.
let later = 0
const now = Date.now
Date.now = () => now() + later
process.on('SIGUSR2', () => {
  later += 24 * 60 * 60 * 1000
  process.stdout.write('A day later\n')
})
