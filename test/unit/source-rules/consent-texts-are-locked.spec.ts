import { beforeAll, describe, expect, it } from 'vitest'
import { isLockedText } from '~~/shared/constants/lockedTexts'
import {
  APP,
  appLabel,
  composableFiles,
  isElement,
  parseExpression,
  parseScript,
  parseSfc,
  propertyOf,
  readSource,
  sfcScriptAsts,
  sfcTemplate,
  staticText,
  vueFiles,
  walkAst,
  walkElements,
  type AstNode,
  type ElementNode,
  type TemplateChildNode,
} from '../../helpers/sourceText'

/**
 * The sentence a shopper accepts is locked (`LOCKED_TEXTS`): a store may not
 * reword the record of what was agreed.
 *
 * Two constructs carry such a sentence: a box the shopper ticks, and a link
 * to the terms of use or the privacy policy (with the words around it). Every
 * text drawn by either must be a locked key of its own component, or come
 * from a typed consent sentence that is in no store's editor
 * (`shared/i18n/*Consent.ts`). A box that records no agreement is listed in
 * `NOT_CONSENT`, so a new box fails here until somebody decides which it is.
 */

/** A box loaded only when it is drawn is one too. */
const BOXES = new Set(['UCheckbox', 'UCheckboxGroup', 'USwitch'].flatMap(box => [box, `Lazy${box}`]))

/** Boxes that are a setting or a choice of the shopper's (or of staff), by file and `v-model`. */
const NOT_CONSENT: readonly string[] = [
  // Staff tools.
  'components/Builder/Publish.vue picked',
  'components/Builder/ReferenceField.vue textsAreMine',
  'components/Builder/SettingField.vue',
  'components/Builder/ThemePanel.vue',
  // The cookie dialog, whose every text is locked.
  'components/Cookie/Preferences.vue',
  // Draws the fields a form declares; declared boxes are checked below.
  'components/DynamicForm/index.vue formState[field.name]',
  // "I understand the old codes stop working": a guard against a slip, recorded nowhere.
  'components/Account/2Fa/RecoveryCodes/Generate.vue confirmed',
  'components/variants/webside/Account/2Fa/RecoveryCodes/Generate.vue confirmed',
  'components/Storefront/Account/TwoFactorTotpDeactivate.vue showConfirmation',
  'components/variants/webside/Storefront/Account/TwoFactorTotpDeactivate.vue showConfirmation',
  // Settings and choices.
  'components/Account/2Fa/WebAuthn/AddForm.vue state.passwordless',
  'components/Account/subscriptions/SubscriptionTopicCard.vue',
  'components/Account/subscriptions/StoreEmailsList.vue',
  'components/variants/webside/Account/subscriptions/SubscriptionTopicCard.vue',
  'components/variants/webside/Account/subscriptions/StoreEmailsList.vue',
  // This browser's own notices, on or off: a setting; the browser's question is the yes, and no offer is sent.
  'components/Account/Notifications/PushSettings.vue',
  // The street has no number: a fact about the address.
  'components/Form/StreetInput.vue',
  'components/Checkout/DocumentChoice.vue formState.billingSameAsShipping',
  'components/variants/webside/Checkout/DocumentChoice.vue',
  'components/variants/webside/Checkout/DocumentChoice.vue formState.billingSameAsShipping',
  'components/Checkout/DeliveryAddress.vue formState.saveAddress',
  'components/variants/webside/Checkout/DeliveryAddress.vue formState.saveAddress',
  'components/Products/Filters/Availability.vue',
  'components/Products/Filters/AttributeValues.vue',
  'components/Products/Filters/BrandValues.vue',
  'components/variants/webside/Products/Filters/AvailabilityFilter.vue',
  // Boxes of a form the store makes: their words are its page's, not a text of ours, and Django keeps each question as it was asked with its answer.
  'components/PageSection/Element/FormField.vue several',
  'components/PageSection/Element/FormField.vue ticked',
  // Which lines of an order a withdrawal is about.
  'components/Withdrawal/Lines.vue line.selected',
]

/** Fields a form declares with a checkbox, by file and field name: none records an agreement. */
const DECLARED_BOXES: readonly string[] = [
  'components/variants/webside/Account/2Fa/WebAuthn/AddForm.vue passwordless',
]

/** Consent sentences from typed modules, which the text catalogue never sees. */
const TYPED_SENTENCE = /^(?:consent|newsletter\.consent\.value)\.(?:before|privacy|after)$/
/** The sentence on the withdrawal function: locked global texts (`withdrawal.*`). What a store's own form asks for: part of its page, kept with every answer. */
const OTHER_LOCKED_SOURCES = new Set(['withdrawalInformation', 'part.purpose'])

const TEXT_PROPS = new Set(['label', 'description', 'title', 'help', 'aria-label'])
const LEGAL_ROUTES = new Set(['terms-of-use', 'privacy-policy'])
/** Any mention of a legal route, however it is written, but the legal pages' `route` prop: what the parse of the links must account for. */
const LEGAL_MENTION = new RegExp(`(?<![\\w-])(?<!route=")(?:${[...LEGAL_ROUTES].join('|')})(?![\\w-])`, 'g')

/** The `v-model` expression of an element, or the empty string. */
function modelOf(node: ElementNode): string {
  for (const prop of node.props) {
    if (prop.type === 7 && prop.name === 'model' && prop.exp && 'content' in prop.exp) return String(prop.exp.content)
  }
  return ''
}

/** Whether an expression calls `localePath` with a legal route, by name or as `{ name }`. */
function linksToLegal(expression: string): boolean {
  let found = false
  walkAst(parseExpression(expression), (node) => {
    if (node.type !== 'CallExpression' || node.callee.name !== 'localePath') return
    const [to] = node.arguments as AstNode[]
    const route = to?.type === 'ObjectExpression' ? propertyOf(to, 'name') : to
    if (LEGAL_ROUTES.has(staticText(route) ?? '')) found = true
  })
  return found
}

const isLegalLink = (node: ElementNode) => node.props.some(prop =>
  prop.type === 7 && prop.name === 'bind' && !!prop.exp && 'content' in prop.exp && linksToLegal(String(prop.exp.content)),
)

type DrawnText = { expression: string } | { literal: string } | { unreadable: string }

/** Every text an element's subtree draws, or a binding that hides which. */
function drawnTexts(node: ElementNode): DrawnText[] {
  const out: DrawnText[] = []
  const visit = (child: TemplateChildNode) => {
    // Vue's node types: 2 text, 5 interpolation.
    if (child.type === 5 && 'content' in child.content) out.push({ expression: String(child.content.content) })
    else if (child.type === 2 && /\p{L}/u.test(child.content)) out.push({ literal: child.content.trim() })
    else if (isElement(child)) {
      for (const prop of child.props) {
        if (prop.type === 6 && TEXT_PROPS.has(prop.name) && prop.value) out.push({ literal: prop.value.content })
        if (prop.type !== 7 || !prop.exp || !('content' in prop.exp)) continue
        const bound = prop.arg && 'content' in prop.arg ? String(prop.arg.content) : ''
        if (prop.name === 'text' || prop.name === 'html' || (prop.name === 'bind' && TEXT_PROPS.has(bound))) {
          out.push({ expression: String(prop.exp.content) })
        }
        // A spread, and a box group's `items`, carry labels no template shows.
        else if (prop.name === 'bind' && (!bound || bound === 'items')) {
          out.push({ unreadable: `<${child.tag}> binds ${bound || 'a spread'} (${prop.exp.content})` })
        }
      }
      child.children.forEach(visit)
    }
  }
  visit(node)
  return out
}

/** Why the text an expression draws is not locked: a locked `t('key')`, or a choice (`a ? b : c`) of two. */
function problemWithExpression(node: AstNode, source: string, namespace: string): string | undefined {
  if (node.type === 'ConditionalExpression') {
    return problemWithExpression(node.consequent, source, namespace) ?? problemWithExpression(node.alternate, source, namespace)
  }
  // A space between two texts says nothing.
  if (node.type === 'StringLiteral' && node.value.trim() === '') return undefined
  if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && (node.callee.name === 't' || node.callee.name === '$t')) {
    const key: AstNode | undefined = node.arguments[0]
    if (key?.type === 'StringLiteral') {
      const owner = node.callee.name === '$t' ? 'global' : namespace
      return isLockedText(owner, key.value) ? undefined : `${owner} "${key.value}" is not locked`
    }
  }
  return `"${source}" is no locked key`
}

/** Why a drawn text is not locked, or `undefined` when it is. */
function problemWith(text: DrawnText, namespace: string): string | undefined {
  if ('unreadable' in text) return `${text.unreadable}, whose text cannot be read`
  if ('literal' in text) return `the literal "${text.literal}"`
  const source = text.expression.trim()
  if (TYPED_SENTENCE.test(source) || OTHER_LOCKED_SOURCES.has(source)) return
  return problemWithExpression(parseExpression(source), source, namespace)
}

interface Region { file: string, node: ElementNode }

let files: string[]
const boxes: Region[] = []
const legal: Region[] = []

beforeAll(() => {
  files = vueFiles(APP)
  for (const file of files) {
    walkElements(sfcTemplate(file), (node, ancestors) => {
      if (BOXES.has(node.tag)) boxes.push({ file, node })
      if (isLegalLink(node)) legal.push({ file, node: ancestors.at(-1) ?? node })
    })
  }
})

const idOf = ({ file, node }: Region) => `${appLabel(file)} ${modelOf(node)}`.trim()
const offendersIn = (regions: readonly Region[]) => [...new Set(regions.flatMap(({ file, node }) => {
  const namespace = appLabel(file).replace(/\.vue$/, '')
  return drawnTexts(node)
    .map(text => problemWith(text, namespace))
    .filter(problem => problem !== undefined)
    .map(problem => `${appLabel(file)}: ${problem}`)
}))]

/** Occurrences of `pattern` in the templates' source, comments aside: the parse must see each one. */
const inTemplates = (pattern: RegExp) => files.reduce((total, file) => {
  const count = (source: string) => source.match(pattern)?.length ?? 0
  let found = count(parseSfc(file).template?.content ?? '')
  const subtractComments = (nodes: readonly TemplateChildNode[]) => {
    for (const node of nodes) {
      // Vue's node type 3: a comment.
      if (node.type === 3) found -= count(node.content)
      else if (isElement(node)) subtractComments(node.children)
    }
  }
  subtractComments(sfcTemplate(file)?.children ?? [])
  return total + found
}, 0)

describe('consent texts', () => {
  it('are looked for in every box and legal link of the templates', () => {
    expect(boxes.length).toBe(inTemplates(/<(?:(?:Lazy)?(?:UCheckbox|UCheckboxGroup|USwitch)|u-checkbox|u-switch)(?![\w-])/g))
    expect(legal.length).toBe(inTemplates(LEGAL_MENTION))
    expect(boxes.length).toBeGreaterThan(0)
    expect(legal.length).toBeGreaterThan(0)
  })

  it('are locked in every box that records an agreement', () => {
    expect(offendersIn(boxes.filter(region => !NOT_CONSENT.includes(idOf(region))))).toEqual([])
  })

  it('are locked beside every link to the terms or the privacy policy', () => {
    expect(offendersIn(legal)).toEqual([])
  })

  it('list no box that is gone', () => {
    const present = new Set(boxes.map(idOf))
    expect(NOT_CONSENT.filter(id => !present.has(id))).toEqual([])
  })

  it('declare no other checkbox field in a form schema', () => {
    const declared = files.flatMap(file => sfcScriptAsts(file).flatMap(({ program }) => {
      const found: string[] = []
      walkAst(program, (node) => {
        if (node.type !== 'ObjectExpression') return
        const value = (key: string) => node.properties.find((p: AstNode) => p.type === 'ObjectProperty' && p.key.name === key)?.value
        const isBox = ['as', 'type'].some(key => value(key)?.type === 'StringLiteral' && value(key).value === 'checkbox')
        if (isBox && value('name')) found.push(`${appLabel(file)} ${value('name').value}`)
      })
      return found
    }))
    expect(declared).toEqual(DECLARED_BOXES)
  })

  it('build no consent sentence from editable texts', () => {
    const programs = [
      ...files.flatMap(file => sfcScriptAsts(file).map(({ program }) => ({ file, program }))),
      ...composableFiles().map(file => ({ file, program: parseScript(readSource(file)) })),
    ]
    const built = programs.flatMap(({ file, program }) => {
      const found: string[] = []
      walkAst(program, (node) => {
        if (node.type !== 'ObjectExpression') return
        const keys = new Set(node.properties.map((p: AstNode) => p.key?.name))
        if (['before', 'privacy', 'after'].every(key => keys.has(key))) found.push(appLabel(file))
      })
      return found
    })
    expect(built).toEqual([])
  })
})
