import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'
import { REPO, parseScript, readSource, walkAst } from '../../helpers/sourceText'
import type { AstNode } from '../../helpers/sourceText'

/**
 * Generated OpenAPI Zod schemas (`shared/openapi/zod.gen.ts` and
 * `shared/openapi-allauth/zod.gen.ts`, ~1,930 exports) must stay out of
 * app auto-imports (#987).
 *
 * Nuxt's `vueTemplate` addon injects every app auto-import into Vue's
 * `ComponentCustomProperties` wrapped in `UnwrapRef<typeof import(...)>`,
 * which adds ~3.4 GB of heap and ~6.7M symbols to `nuxt typecheck`.
 * Server routes still auto-import them via `nitro.imports.dirs`; app and
 * shared code import the few schemas they need explicitly.
 */
function importsExtendHook(): AstNode | undefined {
  let found: AstNode | undefined
  walkAst(parseScript(readSource(resolve(REPO, 'nuxt.config.ts'))), (node) => {
    if (node.type === 'ObjectProperty' && !node.computed && node.key.name === 'hooks' && node.value.type === 'ObjectExpression') {
      for (const property of node.value.properties) {
        const keyName = property.key?.type === 'StringLiteral' ? property.key.value : property.key?.name
        if (keyName === 'imports:extend') found = property
      }
    }
  })
  return found
}

describe('generated OpenAPI Zod schemas stay out of app auto-imports', () => {
  it('filters zod.gen.ts in nuxt.config.ts hooks["imports:extend"]', () => {
    const hook = importsExtendHook()
    expect(hook, 'hooks["imports:extend"] must exist in nuxt.config.ts').toBeDefined()

    const literals: string[] = []
    walkAst(hook!, (node) => {
      if (node.type === 'StringLiteral') literals.push(node.value)
    })
    expect(literals).toContain('/zod.gen.ts')
  })

  it('leaves no zod.gen reference in .nuxt/types/imports.d.ts', () => {
    const dtsPath = resolve(REPO, '.nuxt/types/imports.d.ts')
    if (!existsSync(dtsPath)) return

    const content = readSource(dtsPath)
    const matches = content.split('\n').filter(line => line.includes('zod.gen'))
    expect(matches).toEqual([])
  })
})
