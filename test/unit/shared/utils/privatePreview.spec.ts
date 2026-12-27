import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { hasExtractedPayload, isCachedSsrRoute } from '~~/shared/constants/prerender'
import { builderDocumentOutlet, builderDocumentPrivate, builderSurfaceOf } from '~~/shared/utils/builderEditor'
import { PRIVATE_PAGES, privatePageIsOneOfMany, privatePageStates, privatePreviewOf, privatePreviewPath, privatePreviewState } from '~~/shared/utils/privatePreview'
import { callsIn, propertyOf, staticText, vueFiles, APP } from '../../../helpers/sourceText'

const KEYS = Object.keys(PRIVATE_PAGES)

describe('the address of a private page\'s preview', () => {
  it.each(KEYS)('of %s is read back in every language, is the editor\'s canvas and is drawn by a cached render', (key) => {
    const path = privatePreviewPath(key)!
    for (const address of [path, `/en${path}`, `${path}/`, `/en${path}?builder-canvas#x`]) {
      expect([privatePreviewOf(address), builderSurfaceOf(address)]).toEqual([key, 'canvas'])
    }
    expect([isCachedSsrRoute(path), isCachedSsrRoute(`/en${path}`), hasExtractedPayload(path)]).toEqual([true, true, true])
    expect([builderDocumentOutlet(`template:${key}`), builderDocumentPrivate(`template:${key}`)]).toEqual([path, true])
  })

  it.each(['/cart', '/checkout', '/account', '/_builder', '/_builder/template', '/_builder/template/', '/_builder/template/orders', '/_builder/template/cart/more', '/_builder/template/constructor', '/en/cart?x=/_builder/template/cart'])('is not %s', (path) => {
    expect(privatePreviewOf(path)).toBeUndefined()
    expect(builderSurfaceOf(path)).not.toBe('canvas')
  })

  it('names one of the states its page has, or the first', () => {
    expect(privatePageStates('cart')).toEqual(['full', 'empty', 'sold-out'])
    expect([...KEYS.filter(key => key !== 'cart'), 'contact'].flatMap(privatePageStates)).toEqual([])
    const states = ['', '?state=empty&builder-canvas', '?builder-canvas&state=sold-out#x', '?state=other', '?x=?state=empty'].map(query => privatePreviewState(`/en/_builder/template/cart${query}`))
    expect(states).toEqual(['full', 'empty', 'sold-out', 'full', 'full'])
    expect([privatePreviewState('/_builder/template/checkout?state=empty'), privatePreviewState('/cart?state=empty')]).toEqual(['full', 'full'])
  })

  it('stands for other pages where its template draws them too', () => {
    expect([...KEYS, 'contact', 'constructor'].filter(privatePageIsOneOfMany)).toEqual(['account-page', 'sign-in', 'sign-up'])
  })

  it('belongs to a template alone', () => {
    expect([builderDocumentPrivate('page:cart'), builderDocumentPrivate('template:contact'), builderDocumentPrivate('theme')]).toEqual([false, false, false])
    expect([builderDocumentOutlet('page:cart'), privatePreviewPath('contact')]).toEqual([undefined, undefined])
  })

  it('is an alias of exactly one page file, for each private page and for nothing else', () => {
    const aliases = vueFiles(resolve(APP, 'pages'))
      .filter(file => readFileSync(file, 'utf8').includes('alias'))
      .flatMap(file => callsIn(file, /^definePageMeta$/).map(({ call }) => staticText(propertyOf(call.arguments[0], 'alias'))))
    expect(aliases.sort()).toEqual(KEYS.map(key => privatePreviewPath(key)).sort())
  })
})
