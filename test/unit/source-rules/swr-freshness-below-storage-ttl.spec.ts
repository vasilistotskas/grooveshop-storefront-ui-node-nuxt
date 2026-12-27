import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CACHE_STORAGE_TTL_SECONDS,
  CUSTOM_PAGE_SWR_TTL,
  PRERENDERED_SWR_TTL,
  SITEMAP_SWR_TTL,
  SWR_ROUTE_PATTERN_RULES,
  SWR_ROUTE_RULES,
} from '~~/shared/constants/prerender'
import { REPO, parseScript, propertyOf, readSource, withoutComments, walkAst } from '../../helpers/sourceText'
import type { AstNode } from '../../helpers/sourceText'

/**
 * Every `swr` route rule's freshness must be strictly shorter than the
 * cache storage TTL (`CACHE_STORAGE_TTL_SECONDS`).
 *
 * Nitro gives an `swr` entry no storage TTL of its own (`setOpts` is
 * only passed when `!opts.swr`, `nitropack/dist/runtime/internal/cache.mjs`),
 * so the Redis driver's own TTL (`NUXT_REDIS_TTL`, 86400 s in production,
 * defaulted in `nuxt.config.ts` to `CACHE_STORAGE_TTL_SECONDS`) is the
 * entry's lifetime. When a rule's `swr` freshness equals or exceeds that
 * lifetime (as `/sitemap.xml`'s `swr: 60 * 60 * 24` did), the entry is
 * evicted at the exact moment it turns stale and nothing is ever served
 * stale during an outage.
 */

const KNOWN_TTL_CONSTANTS: Readonly<Record<string, number>> = {
  SITEMAP_SWR_TTL,
  PRERENDERED_SWR_TTL,
  CUSTOM_PAGE_SWR_TTL,
}

const KNOWN_TTL_MAPS: Readonly<Record<string, Readonly<Record<string, number>>>> = {
  SWR_ROUTE_RULES,
  SWR_ROUTE_PATTERN_RULES,
}

function evaluateStaticNumber(node: AstNode): number | undefined {
  if (node.type === 'NumericLiteral') return node.value
  if (node.type === 'UnaryExpression' && node.operator === '-') {
    const inner = evaluateStaticNumber(node.argument)
    return inner === undefined ? undefined : -inner
  }
  if (node.type === 'BinaryExpression') {
    const left = evaluateStaticNumber(node.left)
    const right = evaluateStaticNumber(node.right)
    if (left === undefined || right === undefined) return undefined
    if (node.operator === '*') return left * right
    if (node.operator === '+') return left + right
    if (node.operator === '-') return left - right
    if (node.operator === '/') return left / right
  }
  return undefined
}

function findEnclosingEntriesMap(parents: readonly AstNode[]): string | undefined {
  for (let i = parents.length - 1; i >= 0; i--) {
    const parent = parents[i]
    if (parent?.type !== 'CallExpression') continue
    // Walk up to `Object.fromEntries(Object.entries(<MAP>)...)`
    let foundMap: string | undefined
    walkAst(parent, (n) => {
      if (
        !foundMap
        && n.type === 'CallExpression'
        && n.callee.type === 'MemberExpression'
        && n.callee.object.name === 'Object'
        && n.callee.property.name === 'entries'
        && n.arguments[0]?.type === 'Identifier'
        && n.arguments[0].name in KNOWN_TTL_MAPS
      ) {
        foundMap = n.arguments[0].name
      }
    })
    if (foundMap) return foundMap
  }
  return undefined
}

interface SwrEntry {
  source: string
  freshness: number | undefined
}

function nuxtConfigObject(): AstNode {
  const program = parseScript(readSource(resolve(REPO, 'nuxt.config.ts')))
  let configObj: AstNode | undefined
  walkAst(program, (node) => {
    if (
      !configObj
      && node.type === 'CallExpression'
      && node.callee.type === 'Identifier'
      && node.callee.name === 'defineNuxtConfig'
      && node.arguments[0]?.type === 'ObjectExpression'
    ) {
      configObj = node.arguments[0]
    }
  })
  if (!configObj) throw new Error('defineNuxtConfig({...}) not found in nuxt.config.ts')
  return configObj
}

function routeRulesSwrEntries(routeRules: AstNode): { entries: SwrEntry[], totalSwrProps: number } {
  const entries: SwrEntry[] = []
  let totalSwrProps = 0

  walkAst(routeRules, (node, parents) => {
    if (
      node.type !== 'ObjectProperty'
      || node.computed
      || node.key.type !== 'Identifier'
      || node.key.name !== 'swr'
    ) return

    totalSwrProps++

    if (node.value.type === 'BooleanLiteral' && node.value.value === false) {
      return
    }

    const line = node.loc?.start.line ?? 0

    if (node.value.type === 'Identifier' && node.value.name in KNOWN_TTL_CONSTANTS) {
      entries.push({
        source: `nuxt.config.ts:${line} (${node.value.name})`,
        freshness: KNOWN_TTL_CONSTANTS[node.value.name],
      })
      return
    }

    const staticNum = evaluateStaticNumber(node.value)
    if (staticNum !== undefined) {
      entries.push({
        source: `nuxt.config.ts:${line} (literal ${staticNum})`,
        freshness: staticNum,
      })
      return
    }

    if (node.value.type === 'Identifier') {
      const mapName = findEnclosingEntriesMap(parents)
      const map = mapName ? KNOWN_TTL_MAPS[mapName] : undefined
      if (mapName && map) {
        for (const [route, ttl] of Object.entries(map)) {
          entries.push({
            source: `${mapName}[${JSON.stringify(route)}] (nuxt.config.ts:${line})`,
            freshness: ttl,
          })
        }
        return
      }
    }

    // Fail closed on any unrecognised `swr` value (e.g. bare `swr: true` or an untracked variable).
    entries.push({
      source: `nuxt.config.ts:${line} (unrecognised ${node.value.type})`,
      freshness: undefined,
    })
  })

  return { entries, totalSwrProps }
}

describe('swr freshness stays below the Redis storage TTL', () => {
  const config = nuxtConfigObject()

  it('defaults runtimeConfig.redis.ttl to CACHE_STORAGE_TTL_SECONDS', () => {
    const runtimeConfig = propertyOf(config, 'runtimeConfig')
    const redis = propertyOf(runtimeConfig, 'redis')
    const ttl = propertyOf(redis, 'ttl')

    expect(ttl, 'runtimeConfig.redis.ttl must exist').toBeDefined()
    let usesConstant = false
    walkAst(ttl!, (node) => {
      if (node.type === 'Identifier' && node.name === 'CACHE_STORAGE_TTL_SECONDS') {
        usesConstant = true
      }
    })
    expect(usesConstant, 'runtimeConfig.redis.ttl must default to CACHE_STORAGE_TTL_SECONDS').toBe(true)
    expect(CACHE_STORAGE_TTL_SECONDS).toBe(86400)
  })

  it('parses every swr property in nuxt.config.ts routeRules and refuses any >= CACHE_STORAGE_TTL_SECONDS', () => {
    const routeRules = propertyOf(config, 'routeRules')
    expect(routeRules, 'routeRules must exist in nuxt.config.ts').toBeDefined()

    // Loose count over the routeRules slice so no form is silently skipped by the AST walk.
    const rawSource = readSource(resolve(REPO, 'nuxt.config.ts'))
    const start = routeRules!.start as number
    const end = routeRules!.end as number
    const looseCount = (withoutComments(rawSource.slice(start, end)).match(/\bswr\s*:/g) ?? []).length

    const { entries, totalSwrProps } = routeRulesSwrEntries(routeRules!)
    expect(totalSwrProps).toBe(looseCount)
    expect(entries.length).toBeGreaterThan(0)

    const violations = entries.filter(
      ({ freshness }) => freshness === undefined || freshness <= 0 || freshness >= CACHE_STORAGE_TTL_SECONDS,
    )
    expect(violations).toEqual([])
  })

  it('keeps the custom-page SWR handler below CACHE_STORAGE_TTL_SECONDS', () => {
    const handlerAst = parseScript(readSource(resolve(REPO, 'server/handlers/custom-page.ts')))
    let usesCustomPageTtl = false
    walkAst(handlerAst, (node) => {
      if (
        node.type === 'ObjectProperty'
        && !node.computed
        && node.key.type === 'Identifier'
        && node.key.name === 'maxAge'
        && node.value.type === 'Identifier'
        && node.value.name === 'CUSTOM_PAGE_SWR_TTL'
      ) {
        usesCustomPageTtl = true
      }
    })
    expect(usesCustomPageTtl).toBe(true)
    expect(CUSTOM_PAGE_SWR_TTL).toBeGreaterThan(0)
    expect(CUSTOM_PAGE_SWR_TTL).toBeLessThan(CACHE_STORAGE_TTL_SECONDS)
  })
})
