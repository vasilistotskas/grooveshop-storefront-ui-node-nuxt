import { describe, it, expect } from 'vitest'
import { HIDDEN_LABEL_FIELD_UI } from '~/utils/formField'
import {
  APP,
  appLabel,
  boundAttribute,
  parseExpression,
  propertyOf,
  readSource,
  sfcScriptAsts,
  sfcTemplate,
  staticText,
  vueFiles,
  walkAst,
  walkElements,
} from '../../helpers/sourceText'
import type { AstNode } from '../../helpers/sourceText'

/**
 * Every `UFormField` whose label is visually hidden (`sr-only`) must use
 * `HIDDEN_LABEL_FIELD_UI` so Nuxt UI's default vertical `container: 'mt-1'`
 * (4 px top margin) is cleared with `container: 'mt-0'`.
 *
 * Without `container: 'mt-0'`, an inline field beside its submit button
 * (coupon, gift card, loyalty points, balance check, newsletter) stands
 * 4 px lower than the button in every design.
 */
const SR_ONLY = /(?:^|\s)sr-only(?:$|\s)/

function declaredObject(file: string, name: string): AstNode | undefined {
  let init: AstNode | undefined
  for (const { program } of sfcScriptAsts(file)) {
    walkAst(program, (node) => {
      if (node.type === 'VariableDeclarator' && node.id.type === 'Identifier' && node.id.name === name) init = node.init
    })
  }
  if (init?.type === 'CallExpression' && init.callee.name === 'computed') {
    const getter = init.arguments[0]
    init = getter?.body?.type === 'BlockStatement'
      ? getter.body.body.find((s: AstNode) => s.type === 'ReturnStatement')?.argument
      : getter?.body
  }
  return init?.type === 'TSAsExpression' || init?.type === 'TSSatisfiesExpression' ? init.expression : init
}

function exprReferencesHelper(node: AstNode | undefined, file: string): boolean {
  if (!node) return false
  if (node.type === 'Identifier') {
    if (node.name === 'HIDDEN_LABEL_FIELD_UI') return true
    return exprReferencesHelper(declaredObject(file, node.name), file)
  }
  if (node.type === 'ConditionalExpression') {
    return exprReferencesHelper(node.consequent, file) || exprReferencesHelper(node.alternate, file)
  }
  if (node.type === 'ObjectExpression') {
    return node.properties.some(
      (p: AstNode) => p.type === 'SpreadElement' && exprReferencesHelper(p.argument, file),
    )
  }
  return false
}

function exprHidesLabelInline(node: AstNode | undefined, file: string): boolean {
  if (!node) return false
  if (node.type === 'Identifier') {
    if (node.name === 'HIDDEN_LABEL_FIELD_UI') return false
    return exprHidesLabelInline(declaredObject(file, node.name), file)
  }
  if (node.type === 'ConditionalExpression') {
    return exprHidesLabelInline(node.consequent, file) || exprHidesLabelInline(node.alternate, file)
  }
  if (node.type === 'ObjectExpression') {
    const labelText = staticText(propertyOf(node, 'label'))
    return labelText !== undefined && SR_ONLY.test(labelText)
  }
  return false
}

describe('UFormField with a hidden label', () => {
  it('HIDDEN_LABEL_FIELD_UI hides the label for screen readers and clears the 4 px container margin', () => {
    expect(HIDDEN_LABEL_FIELD_UI).toEqual({
      label: 'sr-only',
      container: 'mt-0',
    })
  })

  it('every UFormField that hides its label uses HIDDEN_LABEL_FIELD_UI in every design', () => {
    const files = vueFiles(APP)
    const inlineOffenders: string[] = []
    let parsedHelperUses = 0
    let looseHelperUses = 0

    for (const file of files) {
      const raw = readSource(file)
      const looseMatches = raw.match(/\bHIDDEN_LABEL_FIELD_UI\b/g)
      if (looseMatches) looseHelperUses += looseMatches.length

      walkElements(sfcTemplate(file), (node) => {
        if (!/^(Lazy)?UFormField$/.test(node.tag)) return
        const uiAttr = boundAttribute(node, 'ui')
        if (!uiAttr) return
        const expr = parseExpression(uiAttr)
        if (exprHidesLabelInline(expr, file)) {
          inlineOffenders.push(`${appLabel(file)}:${node.loc.start.line}: uses inline label: 'sr-only' instead of HIDDEN_LABEL_FIELD_UI`)
        }
        if (exprReferencesHelper(expr, file)) {
          parsedHelperUses++
        }
      })
    }

    expect(inlineOffenders, 'use HIDDEN_LABEL_FIELD_UI so container: mt-0 is always applied').toEqual([])
    expect(parsedHelperUses).toBeGreaterThanOrEqual(14)
    expect(parsedHelperUses).toBe(looseHelperUses)
  })
})
