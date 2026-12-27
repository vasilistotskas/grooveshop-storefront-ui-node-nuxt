import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { describe, it, expect } from 'vitest'

interface ViteTransformPlugin {
  name: string
  transform?: {
    handler: (code: string, id: string) => Promise<{ code: string } | undefined>
  }
}

interface UnheadBundlerVite {
  Unhead: (options?: Record<string, unknown>) => ViteTransformPlugin[]
}

/**
 * `@unhead/bundler` 3.5.5 passes oxc-parser's deprecated `experimentalRawTransfer`
 * option instead of `rawTransfer`, printing an `OXC_PARSER_EXPERIMENTAL_RAW_TRANSFER`
 * deprecation warning on every Vite/Vitest run with `oxc-parser >= 0.163.0`
 * (storefront #699).
 *
 * Our `patches/@unhead__bundler@3.5.5.patch` probes `rawTransfer` and passes
 * it when the loaded `oxc-parser` reads it. This spec runs the real Vite
 * transform plugin and asserts no deprecation warning is emitted.
 */
describe('@unhead/bundler rawTransfer option', () => {
  it('parses source via oxc-parser without emitting OXC_PARSER_EXPERIMENTAL_RAW_TRANSFER', async () => {
    const rootRequire = createRequire(import.meta.url)
    const nuxtRequire = createRequire(rootRequire.resolve('nuxt/package.json'))
    const unheadVueRequire = createRequire(nuxtRequire.resolve('@unhead/vue'))
    const bundlerVitePath = unheadVueRequire.resolve('@unhead/bundler/vite')

    const { Unhead } = await import(pathToFileURL(bundlerVitePath).href) as UnheadBundlerVite
    const plugins = Unhead({
      devtools: false,
      validate: false,
      lazyHeadPreload: false,
      treeshake: false,
      minify: false,
    })
    const seoMetaPlugin = plugins.find(p => p.name === 'unhead:use-seo-meta-transform')
    expect(seoMetaPlugin?.transform?.handler).toBeTypeOf('function')

    const warnings: Array<{ code?: string, message: string }> = []
    const onWarning = (warning: Error & { code?: string }) => {
      warnings.push({ code: warning.code, message: warning.message })
    }
    process.on('warning', onWarning)

    let result: { code: string } | undefined
    try {
      const source = `import { useSeoMeta } from '@unhead/vue'\nuseSeoMeta({ title: 'Hello' })\n`
      result = await seoMetaPlugin!.transform!.handler(source, 'page.ts')
      // process.emitWarning dispatches 'warning' on the next tick.
      await new Promise<void>(resolve => process.nextTick(resolve))
    }
    finally {
      process.off('warning', onWarning)
    }

    expect(result?.code).toContain('useHead(')
    expect(
      warnings.filter(w => w.code === 'OXC_PARSER_EXPERIMENTAL_RAW_TRANSFER'),
    ).toEqual([])
  })
})
