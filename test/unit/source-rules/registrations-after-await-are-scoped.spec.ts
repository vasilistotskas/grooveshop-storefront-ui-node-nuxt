import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { APP, appLabel, parseScript, readSource, walkAst } from '../../helpers/sourceText'
import type { AstNode } from '../../helpers/sourceText'

/**
 * What an async composable registers after an `await`, a head entry, a
 * request or a watcher, is registered through `useSetupScope`.
 *
 * Vue restores the component after each top-level await of `<script setup>`,
 * not inside a composable. A call there finds neither a component nor a
 * scope, so nothing disposes of what it registered: after a click on the
 * logo, the home page still declared the article just left as its `og:url`,
 * and switching language requested that article's category (2026-12-23).
 *
 * `<script setup>` itself is not covered: the compiler restores it there.
 */

/** Calls that register something for as long as their scope lives, and the scope's own reader. */
const REGISTERS = /^(?:use(?:Head|HeadSafe|SeoMeta|ServerSeoMeta|SchemaOrg|Api|LazyApi|Fetch|LazyFetch|AsyncData|LazyAsyncData|SetupScope)|watch|watchEffect|watchPostEffect|watchSyncEffect)$/

const FUNCTION = new Set(['FunctionDeclaration', 'FunctionExpression', 'ArrowFunctionExpression', 'ObjectMethod'])

function composableFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return composableFiles(path)
    return entry.name.endsWith('.ts') ? [path] : []
  })
}

/** Every node of `fn`'s body that runs when it runs, not in a nested function. */
function ownNodes(fn: AstNode, visit: (node: AstNode) => void) {
  walkAst(fn.body, (node, parents) => {
    if (!parents.some(parent => FUNCTION.has(parent.type))) visit(node)
  })
}

const calledName = (node: AstNode): string | undefined =>
  node.type === 'CallExpression' && node.callee.type === 'Identifier' ? node.callee.name : undefined

const files = composableFiles(join(APP, 'composables'))
const programs = files.map(file => ({ file, program: parseScript(readSource(file)) }))

/** The composables of this app that register something as they run, however deep. */
function registeringWrappers(): Set<string> {
  const declared: AstNode[] = []
  for (const { program } of programs) {
    walkAst(program, (node) => {
      if (node.type === 'FunctionDeclaration' && node.id) declared.push(node)
    })
  }
  const names = new Set<string>()
  let found = true
  while (found) {
    found = false
    for (const fn of declared) {
      if (names.has(fn.id.name)) continue
      ownNodes(fn, (node) => {
        const name = calledName(node)
        if (name && (REGISTERS.test(name) || names.has(name))) {
          names.add(fn.id.name)
          found = true
        }
      })
    }
  }
  return names
}

const WRAPPERS = registeringWrappers()

/** The registering calls after the first `await` of each async function, scoped or not. */
function callsAfterAwait() {
  const scoped: string[] = []
  const unscoped: string[] = []
  for (const { file, program } of programs) {
    walkAst(program, (fn) => {
      if (!FUNCTION.has(fn.type) || !fn.async) return
      let awaitEnd: number | undefined
      const binders = new Set<string>()
      ownNodes(fn, (node) => {
        if (node.type === 'AwaitExpression') awaitEnd = Math.min(awaitEnd ?? node.end!, node.end!)
        if (node.type === 'VariableDeclarator' && node.init && calledName(node.init) === 'useSetupScope') binders.add(node.id.name)
      })
      if (awaitEnd === undefined) return
      walkAst(fn.body, (node, parents) => {
        const name = calledName(node)
        if (!name || !(REGISTERS.test(name) || WRAPPERS.has(name)) || node.start! < awaitEnd!) return
        const site = `${appLabel(file)}:${node.loc?.start.line}: ${name}()`
        if (parents.some(parent => binders.has(calledName(parent) ?? ''))) scoped.push(site)
        else unscoped.push(site)
      })
    })
  }
  return { scoped, unscoped }
}

describe('what is registered after an await goes with the component', () => {
  const { scoped, unscoped } = callsAfterAwait()

  it('finds the composables that register, and the calls it guards', () => {
    expect([...WRAPPERS]).toEqual(expect.arrayContaining(['useFaqSchema', 'useBlogAuthorPerson', 'itemListNode']))
    expect(scoped.length).toBeGreaterThanOrEqual(10)
  })

  it('has no registering call after an await outside the component scope', () => {
    expect(unscoped).toEqual([])
  })
})
