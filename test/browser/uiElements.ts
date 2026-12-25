import type { IncomingMessage, ServerResponse } from 'node:http'
import { staticChildId } from '../../shared/builder/staticParts'
import type { BuilderDocument, BuilderNode } from '../../shared/types/builder'
import { realBlocks } from '../helpers/realBlocks'
import { sendJson } from '../helpers/e2e'
import { browserStoreUpstream } from './store'

/**
 * A page of generated Nuxt UI elements (`free_section`): tabs with elements
 * inside, an accordion, a window opened by a button, price plans, a moving
 * row, a table and a form's field, for the `browser` project and for Django's
 * own validator, which reads the document this file writes.
 */
export const UI_PATH = '/ui-elements'
export const ONE_PATH = (type: string) => `/ui-one-${type.replaceAll('_', '-')}`

const byType = new Map(realBlocks.map(block => [block.type, block]))
type Node = readonly [type: string, settings?: Record<string, unknown>, children?: readonly Node[], parts?: Record<string, { settings?: Record<string, unknown>, children?: readonly Node[] }>]

let nextId = 0
/** A node with every static part its block has, as the editor makes one. */
function build([type, settings = {}, children = [], parts = {}]: Node, id = `n${++nextId}`): [string, BuilderNode] {
  const block = byType.get(type)
  if (!block) throw new Error(`no block ${type}`)
  const own = Object.entries(block.static).map(([slot, part]) =>
    build([part, parts[slot]?.settings, parts[slot]?.children], staticChildId(id, slot)))
  const nodes = [...children.map(child => build(child)), ...own]
  return [id, { type: `${type}@${block.version}`, settings, ...(nodes.length > 0 && { blocks: Object.fromEntries(nodes), blockOrder: nodes.map(([key]) => key) }) }]
}

const documentOf = (...elements: Node[]): BuilderDocument => {
  nextId = 0
  const [id, section] = build(['free_section', { style: { root: { gap: 'lg' } } }, elements], 'section')
  return { sections: { [id]: section }, order: [id] }
}

export const ELEMENTS: Record<string, Node> = {
  tabs: ['tabs', { color: 'primary', variant: 'link', style: { list: { background: 'muted' } } }, [
    ['tabs_item', { label: 'Περιγραφή', icon: 'i-lucide-zap', content: 'Απλό κείμενο μέσα στην καρτέλα' }],
    ['tabs_item', { label: 'Χαρακτηριστικά' }, [
      ['card', { title: 'Κάρτα μέσα σε καρτέλα' }, [
        ['badge', { label: 'Νέο', color: 'success' }],
        ['button', { label: 'Δείτε τα προϊόντα', to: { route: '/products' } }],
      ]],
    ]],
  ]],
  accordion: ['accordion', { type: 'multiple' }, [
    ['accordion_item', { label: 'Πότε θα το λάβω;', content: 'Σε δύο ημέρες.' }],
    ['accordion_item', { label: 'Πώς το επιστρέφω;' }, [['alert', { title: 'Μέσα σε 14 ημέρες', color: 'info' }]]],
  ]],
  modal: ['modal', { title: 'Οδηγός μεγεθών', description: 'Πώς μετράτε' }, [['kbd', { value: 'M' }], ['badge', { label: 'Μέσα στο παράθυρο' }]], { trigger: { settings: { label: 'Οδηγός μεγεθών', variant: 'outline' } } }],
  pricing_plans: ['pricing_plans', { scale: true }, [
    ['pricing_plan', { title: 'Βασικό', price: '10 €', features: ['Ένα', 'Δύο'] }],
    ['pricing_plan', { title: 'Πλήρες', price: '20 €', badge: { label: 'Δημοφιλές' }, highlight: true, features: ['Όλα'] }],
  ]],
  marquee: ['marquee', { pauseOnHover: true, repeat: 3 }, [['badge', { label: 'Δωρεάν αποστολή' }], ['badge', { label: 'Εγγύηση' }]]],
  table: ['table', { caption: 'Μεγέθη' }, [
    ['table_column', { label: 'Μέγεθος' }], ['table_column', { label: 'Στήθος' }],
    ['table_row', { cells: ['S', '90'] }], ['table_row', { cells: ['M', '96'] }],
  ]],
  form: ['form', {}, [['input', { label: 'Το email σας', type: 'email', placeholder: 'email@example.com', required: true, help: 'Θα απαντήσουμε εκεί' }]]],
}

export const UI_DOCUMENT = documentOf(...Object.values(ELEMENTS))
const PLAIN = documentOf(['badge', { label: 'Μόνο ένα σήμα' }])

export function uiStoreUpstream(req: IncomingMessage, res: ServerResponse, url: URL): void {
  const slug = url.pathname.match(/\/builder\/published\/(.+)$/)?.[1]
  const one = Object.keys(ELEMENTS).find(type => ONE_PATH(type) === `/${slug}`)
  const document = `/${slug}` === UI_PATH ? UI_DOCUMENT : slug === 'ui-plain' ? PLAIN : one ? documentOf(ELEMENTS[one]!) : undefined
  if (!document) return browserStoreUpstream(req, res, url)
  sendJson(res, { release: 1, locale: 'el', embeddedVideos: [], theme: null, groups: {}, page: { key: `page:${slug}`, version: 1, settings: {}, ...document } })
}
