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
  readSource,
  sfcScriptAsts,
  sfcTemplate,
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

const BOXES = new Set(['UCheckbox', 'UCheckboxGroup', 'USwitch'])

/** Boxes that are a setting or a choice of the shopper's (or of staff), by file and `v-model`. */
const NOT_CONSENT: readonly string[] = [
  // Staff tools.
  'components/Builder/Publish.vue picked',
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
  'components/Checkout/DocumentChoice.vue formState.billingSameAsShipping',
  'components/variants/webside/Checkout/DocumentChoice.vue',
  'components/variants/webside/Checkout/DocumentChoice.vue formState.billingSameAsShipping',
  'components/Checkout/DeliveryAddress.vue formState.saveAddress',
  'components/variants/webside/Checkout/DeliveryAddress.vue formState.saveAddress',
  'components/Products/Filters/Availability.vue',
  'components/Products/Filters/AttributeValues.vue',
  'components/Products/Filters/BrandValues.vue',
  'components/variants/webside/Products/Filters/AvailabilityFilter.vue',
  // Which lines of an order a withdrawal is about.
  'components/Withdrawal/Lines.vue line.selected',
]

/** Fields a form declares with a checkbox, by file and field name: none records an agreement. */
const DECLARED_BOXES: readonly string[] = [
  'components/variants/webside/Account/2Fa/WebAuthn/AddForm.vue passwordless',
]

/** Consent sentences from typed modules, which the text catalogue never sees. */
const TYPED_SENTENCE = /^(?:consent|newsletter\.consent\.value)\.(?:before|privacy|after)$/
/** The sentence on the withdrawal function: locked global texts (`withdrawal.*`). */
const OTHER_LOCKED_SOURCES = new Set(['withdrawalInformation'])

const TEXT_PROPS = new Set(['label', 'description', 'title', 'help', 'aria-label'])
const LEGAL_LINK = /localePath\('(?:terms-of-use|privacy-policy)'\)/

/** The `v-model` expression of an element, or the empty string. */
function modelOf(node: ElementNode): string {
  for (const prop of node.props) {
    if (prop.type === 7 && prop.name === 'model' && prop.exp && 'content' in prop.exp) return String(prop.exp.content)
  }
  return ''
}

const isLegalLink = (node: ElementNode) => node.props.some(prop =>
  prop.type === 7 && prop.name === 'bind' && !!prop.exp && 'content' in prop.exp && LEGAL_LINK.test(String(prop.exp.content)),
)

/** Every expression or literal that an element's subtree draws as text. */
function drawnTexts(node: ElementNode): Array<{ expression: string } | { literal: string }> {
  const out: Array<{ expression: string } | { literal: string }> = []
  const visit = (child: TemplateChildNode) => {
    // Vue's node types: 2 text, 5 interpolation.
    if (child.type === 5 && 'content' in child.content) out.push({ expression: String(child.content.content) })
    else if (child.type === 2 && /\p{L}/u.test(child.content)) out.push({ literal: child.content.trim() })
    else if (isElement(child)) {
      for (const prop of child.props) {
        if (prop.type === 6 && TEXT_PROPS.has(prop.name) && prop.value) out.push({ literal: prop.value.content })
        if (prop.type === 7 && prop.name === 'bind' && prop.arg && 'content' in prop.arg && TEXT_PROPS.has(String(prop.arg.content)) && prop.exp && 'content' in prop.exp) {
          out.push({ expression: String(prop.exp.content) })
        }
      }
      child.children.forEach(visit)
    }
  }
  visit(node)
  return out
}

/** Why a drawn text is not locked, or `undefined` when it is. */
function problemWith(text: { expression: string } | { literal: string }, namespace: string): string | undefined {
  if ('literal' in text) return `the literal "${text.literal}"`
  const source = text.expression.trim()
  if (TYPED_SENTENCE.test(source) || OTHER_LOCKED_SOURCES.has(source)) return
  const call = parseExpression(source)
  if (call.type === 'CallExpression' && call.callee.type === 'Identifier' && (call.callee.name === 't' || call.callee.name === '$t')) {
    const key: AstNode | undefined = call.arguments[0]
    if (key?.type === 'StringLiteral') {
      const owner = call.callee.name === '$t' ? 'global' : namespace
      return isLockedText(owner, key.value) ? undefined : `${owner} "${key.value}" is not locked`
    }
  }
  return `"${source}" is no locked key`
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
const inTemplates = (pattern: RegExp) => files.reduce((count, file) => {
  const template = parseSfc(file).template?.content.replace(/<!--[\s\S]*?-->/g, '') ?? ''
  return count + (template.match(pattern)?.length ?? 0)
}, 0)

describe('consent texts', () => {
  it('are looked for in every box and legal link of the templates', () => {
    expect(boxes.length).toBe(inTemplates(/<(?:UCheckbox|UCheckboxGroup|USwitch|u-checkbox|u-switch)(?![\w-])/g))
    expect(legal.length).toBe(inTemplates(new RegExp(LEGAL_LINK, 'g')))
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
