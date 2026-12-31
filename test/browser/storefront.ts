import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright-core'
import type { Browser, BrowserContext } from 'playwright-core'
import { BROWSER_ACCEPT, requestAs, startFakeDjango } from '../helpers/e2e'
import type { FakeDjangoHandler, HostResponse } from '../helpers/e2e'
import { browserStoreUpstream, faults, hostOf } from './store'
import type { Design } from './store'

/**
 * The storefront a shopper gets, for the `browser` project: the server of the
 * production build (`.output`, so `pnpm build` first) against the fake Django
 * of `store.ts`, and a headless Chromium to open it in.
 *
 * Started here rather than by `@nuxt/test-utils`: its `setup()` serves a build
 * of its own making and runs it with `NODE_ENV=test`, and its `createPage`
 * gives every page a context of its own, so no two share a cache.
 */
const SERVER = '.output/server/index.mjs'
const MANIFEST = '.output/server/chunks/virtual/precomputed.mjs'

/** How long the server may take to listen: it boots in about a second. */
const BOOT_TIMEOUT_MS = 30_000

export interface Storefront {
  browser: Browser
  /** The address of `path` on the store of `design`, or on the store `under` it (`designOf`). */
  url: (design: Design, path: string, under?: string) => string
  /** What the server sends for `path`, without a browser to draw it. */
  request: (design: Design, path: string, headers?: Record<string, string>, init?: Parameters<typeof requestAs>[3]) => Promise<HostResponse>
  /** Sends the server a signal, for a `preload` that listens to one. */
  signal: (name: NodeJS.Signals) => void
  stop: () => Promise<void>
}

/**
 * `preload` is a module the server loads before it starts, to change what it runs without changing the build.
 * `upstream` is the Django behind it, `gateway` the address of the agent gateway (none answers by default).
 * `channel` is the Chromium to open it in: by default the headless shell, or `chromium` for the whole browser in its
 * new headless mode, which alone can show a notification. `env` is added to the server's variables, and `onLine` is
 * given every line it writes.
 */
export async function startStorefront({ preload, upstream = browserStoreUpstream, gateway = 'http://127.0.0.1:1', channel, env, onLine }: { preload?: URL, upstream?: FakeDjangoHandler, gateway?: string, channel?: 'chromium', env?: Record<string, string>, onLine?: (line: string) => void } = {}): Promise<Storefront> {
  if (!existsSync(SERVER)) throw new Error(`No production build at ${SERVER}: run \`pnpm build\` first`)

  const django = await startFakeDjango(upstream)
  const djangoUrl = `http://127.0.0.1:${django.port}`
  const pictures = `http://assets.localhost:${django.port}`
  const server = spawn(process.execPath, [...(preload ? ['--import', preload.href] : []), SERVER], {
    // Nothing of this process's own environment but what Node needs.
    env: {
      PATH: process.env.PATH,
      TZ: process.env.TZ,
      NODE_ENV: 'production',
      HOST: '127.0.0.1',
      // One the system gives as the server takes it, so no two files that run at once can have the same.
      PORT: '0',
      NUXT_API_BASE_URL: `${djangoUrl}/api/v1`,
      NUXT_DJANGO_URL: djangoUrl,
      NUXT_AGENT_GATEWAY_URL: gateway,
      NUXT_CACHE_BASE: 'memory',
      NUXT_APP_SECRET: 'browser-test-app-secret-32-chars-minimum-abcdef',
      NUXT_PUBLIC_MEDIA_STREAM_ORIGIN: pictures,
      NUXT_PUBLIC_MEDIA_STREAM_PATH: pictures,
      NUXT_PUBLIC_MAPS_TILE_JSON_URL: `${pictures}/tiles.json`,
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  const listening = Promise.withResolvers<number>()
  server.once('exit', code => listening.reject(new Error(`The storefront did not start (exit code ${code}):\n${output.slice(-4000)}`)))
  for (const input of [server.stdout, server.stderr]) {
    createInterface({ input }).on('line', (line) => {
      output += `${line}\n`
      onLine?.(line)
      const [, port] = line.match(/^Listening on http:\/\/127\.0\.0\.1:(\d+)/) ?? []
      if (port) listening.resolve(Number(port))
      // evlog writes one JSON line an event: an answer of the fake Django the storefront refuses is an error here.
      if (line.includes('"level":"error"')) faults.add(`storefront: ${line}`)
    })
  }

  let browser: Browser | undefined
  const stop = async () => {
    await browser?.close()
    // Not SIGTERM: with a request still open the server stayed running after it.
    server.kill('SIGKILL')
    django.server.close()
  }

  const late = setTimeout(() => listening.reject(new Error(`The storefront did not start in ${BOOT_TIMEOUT_MS} ms:\n${output.slice(-4000)}`)), BOOT_TIMEOUT_MS)
  let port: number
  try {
    port = await listening.promise.finally(() => clearTimeout(late))
    browser = await chromium.launch({
      channel,
      args: [
        // Only this machine: a store's page also names hosts of others (social sign-in, fonts).
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE *.localhost',
        // Without a graphics card Chrome draws a page's tiles on its workers. A tile drawn in the background, whose
        // worker is then wanted for something else (the collector of garbage), is finished without a word to whatever
        // shows the frame: it is never shown, and the page's next scroll waits for it for ever, script and all (#887,
        // Chrome's own `CategorizedWorkerPoolJob::Run`). This keeps the tiles out of the background.
        '--disable-best-effort-tasks',
      ],
    })
  }
  catch (error) {
    await stop()
    throw error
  }
  return {
    browser,
    url: (design, path, under) => `http://${under ? `${under}.` : ''}${hostOf(design)}:${port}${path}`,
    request: (design, path, headers, init) => requestAs(new URL(path, `http://127.0.0.1:${port}`), hostOf(design), { ...BROWSER_ACCEPT, ...headers }, init),
    signal: (name) => { server.kill(name) },
    stop,
  }
}

/** The modules that have a script of their own in this build and its file, by the module's path (the server's own manifest). */
const manifest = existsSync(MANIFEST)
  ? (await import(pathToFileURL(MANIFEST).href) as { default: { modules: Record<string, { file: string }> } }).default.modules
  : {}
const chunkUrl = (file: string) => `/_nuxt/${file}`

/** The address of the script of the module at `path` under `app/`. */
export function chunkOf(path: string): string {
  const chunk = manifest[path]
  if (!chunk) throw new Error(`The build has no script of ${path}`)
  return chunkUrl(chunk.file)
}

/** The address of the script of a package's component, by its path under `node_modules/` (the folder above it carries the version). */
export function chunkOfPackage(path: string): string {
  const module = Object.keys(manifest).find(key => key.endsWith(`/node_modules/${path}`))
  if (!module) throw new Error(`The build has no script of ${path}`)
  return chunkOf(module)
}

/** Holds back the script of the module at `path` under `app/`, on every page of `visitor`, until `arrives` is called. */
export async function holdBack(visitor: BrowserContext, path: string): Promise<{ arrives: () => void }> {
  const { promise, resolve } = Promise.withResolvers<true>()
  await visitor.route(`**${chunkOf(path)}`, async (route) => {
    await promise
    await route.continue()
  })
  return { arrives: () => resolve(true) }
}

/** Makes `visitor` a browser that keeps nothing: it refuses `sessionStorage` on every page. */
export async function keepNothing(visitor: BrowserContext): Promise<void> {
  await visitor.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get: () => {
    throw new DOMException('refused', 'SecurityError')
  } }))
}

const componentChunks = new Set(Object.entries(manifest).filter(([path]) => path.startsWith('components/')).map(([, { file }]) => chunkUrl(file)))
/** Whether the script at `url` is one component's own. */
export const isComponentChunk = (url: string) => componentChunks.has(url)
