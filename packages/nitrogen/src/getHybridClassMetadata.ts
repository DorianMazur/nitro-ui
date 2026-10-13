import { Node, type ClassDeclaration } from 'ts-morph'
import { z } from 'zod'
import { NitroConfig } from './config/NitroConfig.js'
import { NitroUserConfigSchema } from './config/NitroUserConfig.js'

const platformsSchema = z.strictObject({
  ios: z.unknown().optional(),
  android: z.unknown().optional(),
})

export const HybridClassMetadataSchema = z.strictObject({
  version: z.literal(1),
  module: NitroUserConfigSchema.pick({
    cxxNamespace: true,
    ios: true,
    android: true,
  }),
  classes: z.record(z.string().min(1), platformsSchema),
})

/** Read serialized metadata without evaluating arbitrary TypeScript expressions. */
function getLiteralTypeValue(node: Node): unknown {
  if (Node.isLiteralTypeNode(node)) {
    const literal = node.getLiteral()
    if (Node.isStringLiteral(literal) || Node.isNumericLiteral(literal)) {
      return literal.getLiteralValue()
    }
    if (Node.isTrueLiteral(literal) || Node.isFalseLiteral(literal)) {
      return literal.getLiteralValue()
    }
  }
  if (Node.isTupleTypeNode(node)) {
    return node.getElements().map(getLiteralTypeValue)
  }
  if (Node.isTypeLiteral(node)) {
    const names = new Set<string>()
    const entries = node.getMembers().map((member): [string, unknown] => {
      if (!Node.isPropertySignature(member) || member.hasQuestionToken()) {
        throw new Error('NitroMetadata must contain literal property types.')
      }
      const nameNode = member.getNameNode()
      let name: string
      if (Node.isStringLiteral(nameNode)) {
        name = nameNode.getLiteralValue()
      } else if (Node.isIdentifier(nameNode)) {
        name = nameNode.getText()
      } else {
        throw new Error('NitroMetadata property names must be literal names.')
      }
      if (names.has(name)) {
        throw new Error(`NitroMetadata repeats property "${name}".`)
      }
      names.add(name)
      return [name, getLiteralTypeValue(member.getTypeNodeOrThrow())]
    })
    return Object.fromEntries(entries)
  }
  throw new Error('NitroMetadata must use literal objects, tuples, and values.')
}

/** Metadata retained by tsc for an imported, generated class declaration. */
export function getHybridClassMetadata(declaration: ClassDeclaration):
  | {
      config: NitroConfig
      platforms: z.infer<typeof platformsSchema>
    }
  | undefined {
  const sourceFile = declaration.getSourceFile()
  if (
    !sourceFile.isDeclarationFile() ||
    sourceFile.getBaseName().endsWith('.nitro.d.ts')
  ) {
    return undefined
  }
  const metadataDeclaration = sourceFile.getTypeAlias('NitroMetadata')
  if (metadataDeclaration == null || !metadataDeclaration.isExported()) {
    return undefined
  }
  const name = declaration.getNameOrThrow()
  const metadata = HybridClassMetadataSchema.parse(
    getLiteralTypeValue(metadataDeclaration.getTypeNodeOrThrow())
  )
  const platforms = metadata.classes[name]
  if (platforms == null) return undefined

  const config = NitroUserConfigSchema.parse(metadata.module)
  return {
    config: new NitroConfig(config),
    platforms: platforms,
  }
}
