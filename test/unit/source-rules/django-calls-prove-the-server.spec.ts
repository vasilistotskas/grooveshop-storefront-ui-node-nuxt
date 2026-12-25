import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { uploadAgent, UPLOAD_FETCH_OPTIONS } from '~~/server/utils/djangoAgent'
import { describe, expect, it } from 'vitest'
import { REPO, relativeLabel, withoutComments } from '../../helpers/sourceText'

/**
 * Every call this server makes to Django proves it is this server's
 * (`storefrontProofHeaders`), and nothing else carries the secret.
 *
 * `backendFetchFor` (and `useBackendFetch` through it) adds it to Django's
 * origins alone, which `backendFetch.spec.ts` holds. This holds the rest:
 * no server file reaches Django by another way, the two that pipe a body
 * there with `proxyRequest` pass the proof themselves, and no other file
 * names the header or takes the secret.
 */
const BACKEND_FETCH = 'server/utils/backendFetch.ts'

const sources = (readdirSync(resolve(REPO, 'server'), { recursive: true }) as string[])
  .filter(entry => entry.endsWith('.ts'))
  .map(entry => resolve(REPO, 'server', entry))
  .map(file => ({ file: relativeLabel(REPO, file), source: withoutComments(readFileSync(file, 'utf-8')) }))

const filesWhere = (test: (source: string) => boolean) =>
  sources.filter(({ source }) => test(source)).map(({ file }) => file).sort()

const others = sources.filter(({ file }) => file !== BACKEND_FETCH)
const proxying = sources.filter(({ source }) => /\bproxyRequest\s*\(/.test(source))

describe('calls to Django', () => {
  it('are piped by the two upload routes, each with the proof and no redirect', () => {
    expect(proxying.map(({ file }) => file).sort()).toEqual([
      'server/api/builder/media/index.post.ts',
      'server/api/contact/attachment.post.ts',
    ])
    for (const { file, source } of proxying) {
      expect(source, file).toContain('...storefrontProofHeaders()')
      expect(source, file).toContain('fetchOptions: UPLOAD_FETCH_OPTIONS')
    }
    expect(UPLOAD_FETCH_OPTIONS).toEqual({ redirect: 'error', dispatcher: uploadAgent })
  })

  it('are otherwise made through backendFetchFor alone', () => {
    const django = others.filter(({ source }) => /\b(?:apiBaseUrl|djangoUrl)\b/.test(source))

    expect(django.length).toBeGreaterThan(100)
    expect(django.filter(({ source }) => /(?<![\w.])(?:fetch|\$fetch|ofetch)\s*[(<.]|from 'node:https?'/.test(source)).map(({ file }) => file)).toEqual([])
  })

  it('are the only ones to carry the secret', () => {
    expect(filesWhere(source => /x-internal-token/i.test(source))).toEqual([BACKEND_FETCH])
    expect(filesWhere(source => source.includes('storefrontProofHeaders'))).toEqual(
      [BACKEND_FETCH, ...proxying.map(({ file }) => file)].sort(),
    )
  })
})
