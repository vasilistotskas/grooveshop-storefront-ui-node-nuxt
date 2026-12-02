import { rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'

/** One prop of a Nuxt UI component as its type states it. */
export interface NuxtUiProp {
  /** The string values it takes when its type is a union of string literals (a theme's `color`), in the type's order. */
  values?: string[]
  /** Whether a plain string is one of the values it takes. */
  acceptsString: boolean
  /** Whether it is `boolean`. */
  isBoolean: boolean
}

/**
 * The props of Nuxt UI components (`<Name>Props`, exported by `@nuxt/ui`), read
 * by the TypeScript compiler with the app's own configuration, so a theme
 * prop's values are this store's theme as the `.nuxt` build of it types them
 * (`nuxt prepare` writes `.nuxt/tsconfig.app.json`). Compiled components
 * declare their props at run time without types, so the types are read, not
 * the components.
 */
export function readNuxtUiProps(root: string, components: readonly string[]): Map<string, Map<string, NuxtUiProp>> {
  const config = ts.getParsedCommandLineOfConfigFile(resolve(root, '.nuxt/tsconfig.app.json'), {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    },
  })
  if (!config) throw new Error('.nuxt/tsconfig.app.json is missing: run `nuxt prepare` first')
  // A file of the app's own, so the program resolves `@nuxt/ui` and `#build` as the app does.
  const entry = resolve(root, `.nuxt/builder-elements.${process.pid}.ts`)
  writeFileSync(entry, components.map(name => `export type ${name} = import('@nuxt/ui').${name}Props\n`).join(''))
  try {
    const program = ts.createProgram([entry], { ...config.options, noEmit: true })
    const checker = program.getTypeChecker()
    const source = program.getSourceFile(entry)!
    return new Map(source.statements.filter(ts.isTypeAliasDeclaration).map((alias) => {
      const type = checker.getTypeAtLocation(alias.name)
      const props = new Map(type.getProperties().map((symbol) => {
        const propType = checker.getNonNullableType(checker.getTypeOfSymbol(symbol))
        const members = propType.isUnion() ? propType.types : [propType]
        const literals = members.filter(member => member.isStringLiteral()).map(member => (member as ts.StringLiteralType).value)
        const acceptsString = members.some(member => (member.flags & ts.TypeFlags.String) !== 0)
        const isBoolean = (propType.flags & ts.TypeFlags.Boolean) !== 0
          || (members.length === 2 && members.every(member => (member.flags & ts.TypeFlags.BooleanLiteral) !== 0))
        return [symbol.name, {
          ...(literals.length === members.length && literals.length > 0 && { values: literals }),
          acceptsString,
          isBoolean,
        }] as const
      }))
      return [alias.name.text, props] as const
    }))
  }
  finally {
    rmSync(entry)
  }
}
