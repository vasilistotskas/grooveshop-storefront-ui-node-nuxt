import { icons as lucide } from '@iconify-json/lucide'
import { beforeAll, describe, expect, it } from 'vitest'
import greek from '~/builder/icons/el.json'
import { loadBuilderIcons, searchBuilderIcons } from '~/utils/builderIcons'
import type { BuilderIconChoice } from '~/utils/builderIcons'
import el from '~/builder/labels/el.json'
import { BUILDER_ICONS } from '~~/shared/builder/icons'

/** What the editor's icon picker offers, and what its search finds, in the installed set. */
const usual = Object.keys(el.usualIcons).map(name => `i-lucide-${name}`)
const labels: Record<string, string> = { ...el.options.icon, ...Object.fromEntries(Object.entries(el.usualIcons).map(([name, label]) => [`i-lucide-${name}`, label])) }
let choices: BuilderIconChoice[]

beforeAll(async () => {
  choices = await loadBuilderIcons(usual, icon => labels[icon] ? [labels[icon]] : [])
})

const found = (query: string) => searchBuilderIcons(choices, query).map(({ icon }) => icon)

describe('the icons offered', () => {
  it('are the usual ones first, then all the rest of the set, each once', () => {
    const icons = choices.map(({ icon }) => icon)
    const current = Object.entries(lucide.icons).filter(([, { hidden }]) => !hidden).map(([name]) => `i-lucide-${name}`)

    expect(new Set(icons).size).toBe(icons.length)
    expect(current.filter(icon => !icons.includes(icon))).toEqual([])
    expect(icons.length).toBe(new Set([...BUILDER_ICONS, ...current]).size)
    expect(icons.slice(0, usual.length)).toEqual(usual)
    const firstOther = choices.findIndex(({ usual }) => !usual)
    expect(choices.slice(firstOther).some(({ usual }) => usual)).toBe(false)
    expect(BUILDER_ICONS.filter(icon => !icons.slice(0, firstOther).includes(icon))).toEqual([])
  })

  // One that an update of the set retired would be offered first and drawn no more in its look.
  it('put no retired icon among the usual ones', () => {
    const names = choices.flatMap(({ icon, usual }) => usual && icon.startsWith('i-lucide-') ? [icon.slice('i-lucide-'.length)] : [])
    expect(names.filter(name => !lucide.icons[name] || lucide.icons[name].hidden)).toEqual([])
  })
})

describe('the search', () => {
  it.each(['καλάθι', 'καλαθι', 'ΚΑΛΑΘΙ', 'καλάθια', 'cart', 'Cart', ' cart '])('finds the cart first for "%s"', (query) => {
    expect(found(query)[0]).toBe('i-lucide-shopping-cart')
  })

  it.each([
    ['δώρα', 'i-lucide-gift'],
    ['τηλέφωνα', 'i-lucide-phone'],
    ['ήλιος', 'i-lucide-sun'],
    ['αστέρι', 'i-lucide-star'],
    ['home', 'i-lucide-house'],
    ['shopping cart', 'i-lucide-shopping-cart'],
    ['πιστωτική κάρτα', 'i-lucide-credit-card'],
    ['τούρτα', 'i-lucide-cake'],
    // The editor's own name of a usual icon.
    ['Κράνος εργασίας', 'i-lucide-hard-hat'],
  ])('finds "%s"', (query, icon) => {
    expect(found(query)[0]).toBe(icon)
  })

  it.each([
    ['carts', 'i-lucide-shopping-cart'], ['cars', 'i-lucide-car'], ['boxes', 'i-lucide-box'], ['cherries', 'i-lucide-cherry'], ['cookies', 'i-lucide-cookie'],
    ['δώρων', 'i-lucide-gift'], ['καφέδες', 'i-lucide-coffee'], ['καφέδων', 'i-lucide-coffee'], ['μηνύματα', 'i-lucide-message-circle'], ['μηνυμάτων', 'i-lucide-message-circle'],
    ['ειδοποιήσεις', 'i-lucide-bell'], ['κάρτες', 'i-lucide-credit-card'],
  ])('finds the plural or genitive "%s"', (query, icon) => {
    expect(found(query)[0]).toBe(icon)
  })

  it('puts a whole word before the start of another', () => {
    const cars = found('car')
    expect(cars[0]).toBe('i-lucide-car')
    expect(cars.indexOf('i-lucide-car-front')).toBeLessThan(cars.indexOf('i-lucide-shopping-cart'))
  })

  it('asks for every word, finds nothing for nonsense, and gives all for none', () => {
    expect(found('shopping').length).toBeGreaterThan(found('shopping cart').length)
    expect(found('ξψξψξψ')).toEqual([])
    expect(found('  ')).toHaveLength(choices.length)
  })
})

describe('the Greek words', () => {
  const names = [...Object.entries(lucide.icons).flatMap(([name, { hidden }]) => hidden ? [] : [name]), ...Object.keys(lucide.aliases!)]

  it('are each for words some icon has in its name', () => {
    expect(Object.keys(greek).filter(part => !names.some(name => `-${name}-`.includes(`-${part}-`)))).toEqual([])
  })

  it('are Greek, in small letters, each once', () => {
    // A brand of its own, and the few words Greek writes in Latin letters.
    const latin = ['email', 'QR', 'Χριστούγεννα']
    const strange = Object.entries(greek).filter(([, words]) => {
      const list = words.split(' ')
      return new Set(list).size !== list.length || list.some(word => !latin.includes(word) && !/^[α-ωάέήίόύώϊϋΐΰς]+$/.test(word))
    })
    expect(strange).toEqual([])
  })

  it('find most of the set', () => {
    const inGreek = choices.filter(({ terms }) => terms.some(term => /[α-ω]/.test(term)))
    expect(inGreek.length / choices.length).toBeGreaterThan(0.8)
  })
})
