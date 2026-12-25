import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parse } from 'vue/compiler-sfc'
import { readBlockMessages } from '../../../modules/text-catalogue/extract'
import { SUPPORTED_LOCALES } from '../../../i18n/locales'
import type { SupportedLocale } from '../../../i18n/locales'
import type { ElementNode, TemplateChildNode } from '../../helpers/sourceText'
import { APP, REPO, appLabel, boundAttribute, isElement, readSource, sfcTemplate, vueFiles, walkElements } from '../../helpers/sourceText'

/**
 * A button or a link says what it is, on every page of every design (the
 * browser's check draws a few of them, storefront #853):
 *
 * - one that shows an icon alone has a name (WCAG 4.1.2): webside's search
 *   field had a button a screen reader read as "button";
 * - one that shows words and has a name of its own keeps the words in it
 *   (WCAG 2.5.3): who speaks to the page says what they read, and "Φίλτρα"
 *   did not find the button named "Άνοιγμα φίλτρων".
 *
 * Read from the templates and the texts beside them, in both languages. A
 * name made of anything but `t('…')` is not judged here.
 */
const CONTROLS = new Set(['UButton', 'button', 'a', 'NuxtLink', 'ULink'])

const attribute = (node: ElementNode, name: string): string | undefined => {
  const plain = node.props.find(prop => prop.type === 6 && prop.name === name)
  return plain?.type === 6 ? plain.value?.content ?? '' : boundAttribute(node, name)
}
/** `v-bind="attrs"` can bring a name along, which the template does not show. */
const spreads = (node: ElementNode) => node.props.some(prop => prop.type === 7 && prop.name === 'bind' && prop.arg === undefined)

/** Whether an attribute says something: there, and not an empty text. */
const says = (node: ElementNode, name: string) => !['', '\'\'', '""', 'undefined', undefined].includes(attribute(node, name)?.trim())

const PICTURES = new Set(['img', 'NuxtImg', 'NuxtPicture'])
/** Whether anything in the control can be read: words, a value, a picture's description, a slot or a component other than an icon or a picture without one. */
const holdsWords = (children: readonly TemplateChildNode[]): boolean => children.some((child) => {
  if (child.type === 2) return child.content.trim() !== ''
  if (child.type === 5) return true
  if (!isElement(child) || child.tag === 'UIcon') return false
  if (PICTURES.has(child.tag) || attribute(child, 'alt') !== undefined) return says(child, 'alt')
  return (child.tagType !== 0 && child.tag !== 'template') || holdsWords(child.children)
})
const nameless = (node: ElementNode) =>
  !spreads(node) && !holdsWords(node.children) && !['label', 'aria-label', 'aria-labelledby', 'title'].some(name => says(node, name))

const controls = (template: ReturnType<typeof sfcTemplate>): ElementNode[] => {
  const found: ElementNode[] = []
  walkElements(template, (node) => {
    // `LazyUButton` is a `UButton` whose script comes later.
    if (CONTROLS.has(node.tag.replace(/^Lazy/, ''))) found.push(node)
  })
  return found
}

const LOCALES_DIR = resolve(REPO, 'i18n/locales')
/** The app's own messages by dotted key: a component without a text of that key takes it from there. */
const shared = Object.fromEntries(SUPPORTED_LOCALES.map((locale) => {
  const flat = new Map<string, string>()
  const add = (value: unknown, path: string) => {
    if (typeof value === 'string') flat.set(path, value)
    else for (const [key, inner] of Object.entries(value as object)) add(inner, path ? `${path}.${key}` : key)
  }
  for (const file of readdirSync(LOCALES_DIR, { recursive: true, encoding: 'utf8' })) {
    if (file.endsWith('.json') && file.split('/').at(-1)!.startsWith(locale)) add(JSON.parse(readFileSync(resolve(LOCALES_DIR, file), 'utf8')), '')
  }
  return [locale, flat]
})) as Record<SupportedLocale, Map<string, string>>

/** The texts an expression picks from, when it is nothing but `t('…')` and the condition between two of them. */
function textsOf(expression: string, texts: (key: string) => string | undefined): string[] | undefined {
  const branches = expression.includes('?') ? expression.slice(expression.indexOf('?') + 1).split(/\s:\s/) : [expression]
  const picked = branches.map(branch => texts(/^\s*t\(\s*'([\w.]+)'[^`]*\)\s*$/.exec(branch)?.[1] ?? ''))
  return picked.every(text => text !== undefined) ? picked : undefined
}
const spoken = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}{}]+/gu, ' ').trim()

describe('a button or a link', () => {
  const all = vueFiles(APP).map(file => [file, controls(sfcTemplate(file))] as const)

  it.each([
    [true, '<UButton icon="i-lucide-x" />'],
    [true, '<LazyUButton icon="i-lucide-x" />'],
    [true, '<UButton icon="i-lucide-x" aria-label="" />'],
    [true, '<UButton icon="i-lucide-x" :aria-label="\'\'" />'],
    [true, '<button><UIcon name="i-lucide-x" /></button>'],
    [true, '<NuxtLink to="/"><img src="a.png" alt=""></NuxtLink>'],
    [true, '<NuxtLink to="/"><NuxtImg src="a.png" alt="" /></NuxtLink>'],
    [true, '<NuxtLink to="/"><span><ImgWithFallback src="a.png" alt="" /></span></NuxtLink>'],
    [false, '<UButton icon="i-lucide-x" :aria-label="t(\'close\')" />'],
    [false, '<LazyUButton :label="t(\'close\')" />'],
    [false, '<NuxtLink to="/"><NuxtImg src="a.png" :alt="name" /></NuxtLink>'],
    [false, '<NuxtLink to="/"><NuxtImg src="a.png" alt="" />{{ name }}</NuxtLink>'],
    [false, '<ULink to="/"><slot /></ULink>'],
  ])('is known to have no name (%s): %s', (without, control) => {
    const template = parse(`<template>${control}</template>`).descriptor.template!.ast

    expect(controls(template).map(nameless)).toEqual([without])
  })

  it('has a name, also when it shows an icon alone', () => {
    const offenders = all.flatMap(([file, nodes]) => nodes
      .filter(nameless)
      .map(node => `${appLabel(file)}:${node.loc.start.line}`))

    expect(all.flatMap(([, nodes]) => nodes).length, 'the walker must still find controls').toBeGreaterThan(500)
    expect(offenders, 'give it a label, or an `:aria-label="t(…)"` when it shows an icon alone').toEqual([])
  })

  it('keeps the words it shows in a name of its own', () => {
    let judged = 0
    const wrong = all.flatMap(([file, nodes]) => SUPPORTED_LOCALES.flatMap((locale) => {
      const own = readBlockMessages(readSource(file), appLabel(file), SUPPORTED_LOCALES).get(locale)
      const text = (key: string) => own?.get(key) ?? shared[locale].get(key)
      return nodes.flatMap((node) => {
        const words = node.children.length === 1 && node.children[0]!.type === 5 ? node.children[0]!.loc.source.replace(/^\{\{|\}\}$/g, '') : undefined
        const shown = textsOf(boundAttribute(node, 'label') ?? words ?? '', text)
        const named = textsOf(boundAttribute(node, 'aria-label') ?? '', text)
        if (!shown || !named) return []
        judged++
        return shown.every((word, index) => spoken(named[index] ?? named[0]!).includes(spoken(word)))
          ? []
          : [`${appLabel(file)}:${node.loc.start.line} (${locale}) shows ${JSON.stringify(shown)}, is named ${JSON.stringify(named)}`]
      })
    }))

    expect(judged, 'the texts must still be found').toBeGreaterThan(20)
    expect(wrong, 'start the name with the words the control shows').toEqual([])
  })
})
